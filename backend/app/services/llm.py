"""Minimal multimodal LLM client over plain HTTPS (Gemini or OpenAI).

Calling the REST APIs directly keeps dependencies small and avoids SDK version churn.
Every caller must handle `LLMUnavailable` and fall back to a deterministic path: the
product works without any LLM key, it just identifies fewer devices automatically and
answers buyer questions from rules.
"""

from __future__ import annotations

import base64
import io
import json
import logging
import re
import time
from typing import Any

import httpx
from PIL import Image

from app.core.config import Settings

logger = logging.getLogger(__name__)

MAX_IMAGE_SIDE = 1024


class LLMUnavailable(Exception):
    def __init__(self, message: str, *, quota_exhausted: bool = False) -> None:
        super().__init__(message)
        self.quota_exhausted = quota_exhausted


# Statuses where another model may still succeed: quota (429), unknown/retired model (404),
# overloaded or failing backend (500/503).
_TRY_NEXT_MODEL = {404, 429, 500, 503}


def _encode_image(image: Image.Image, max_side: int = MAX_IMAGE_SIDE) -> str:
    img = image.convert("RGB")
    img.thumbnail((max_side, max_side))
    buf = io.BytesIO()
    img.save(buf, format="JPEG", quality=85)
    return base64.b64encode(buf.getvalue()).decode()


def parse_json(text: str) -> Any:
    """Parse a JSON reply, tolerating markdown code fences."""
    cleaned = re.sub(r"^```(?:json)?\s*|\s*```$", "", text.strip())
    return json.loads(cleaned)


class LLMClient:
    def __init__(self, settings: Settings) -> None:
        self.provider = settings.llm_provider
        self.settings = settings
        self._http = httpx.Client(timeout=settings.llm_timeout_seconds)
        self.retry_delay_seconds = 2.0

    @property
    def enabled(self) -> bool:
        return self.provider != "none"

    def generate(
        self,
        *,
        system: str,
        prompt: str,
        images: list[Image.Image] | None = None,
        json_mode: bool = False,
        temperature: float = 0.2,
        label_images: bool = False,
    ) -> str:
        """`label_images` prefixes each image with "Photo N:" so replies can refer to it."""
        if not self.enabled:
            raise LLMUnavailable("No LLM provider configured")
        try:
            if self.provider == "gemini":
                return self._gemini(system, prompt, images or [], json_mode, temperature, label_images)
            return self._openai(system, prompt, images or [], json_mode, temperature)
        except LLMUnavailable:
            raise
        except (httpx.HTTPError, KeyError, IndexError, ValueError) as exc:
            logger.warning("LLM call failed (%s): %s", self.provider, exc)
            raise LLMUnavailable(str(exc)) from exc

    def generate_json(self, **kwargs: Any) -> Any:
        text = self.generate(json_mode=True, **kwargs)
        try:
            return parse_json(text)
        except json.JSONDecodeError as exc:
            raise LLMUnavailable(f"LLM returned invalid JSON: {exc}") from exc

    def _gemini(
        self,
        system: str,
        prompt: str,
        images: list[Image.Image],
        json_mode: bool,
        temperature: float,
        label_images: bool,
    ) -> str:
        parts: list[dict[str, Any]] = [{"text": prompt}]
        for index, image in enumerate(images, start=1):
            if label_images:
                parts.append({"text": f"Photo {index}:"})
            data = _encode_image(image, self.settings.gemini_max_image_side)
            parts.append({"inline_data": {"mime_type": "image/jpeg", "data": data}})
        body: dict[str, Any] = {
            "systemInstruction": {"parts": [{"text": system}]},
            "contents": [{"role": "user", "parts": parts}],
            "generationConfig": {"temperature": temperature},
        }
        if json_mode:
            body["generationConfig"]["responseMimeType"] = "application/json"

        models = [self.settings.gemini_model, *self.settings.gemini_fallback_models]
        failures: list[str] = []
        for model in dict.fromkeys(models):  # ordered, de-duplicated
            url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"
            response = self._post_gemini(url, body, model)
            if response is None:
                failures.append("timeout")
                continue
            if response.status_code in _TRY_NEXT_MODEL:
                failures.append(str(response.status_code))
                logger.warning("Gemini model %s returned %s; trying next model", model, response.status_code)
                continue
            response.raise_for_status()
            candidates = response.json().get("candidates") or []
            parts = (candidates[0].get("content") or {}).get("parts") if candidates else None
            text = "".join(p.get("text", "") for p in parts or [])
            if not text:
                # Blocked, cut off or empty reply (finishReason SAFETY / MAX_TOKENS / ...).
                reason = candidates[0].get("finishReason") if candidates else "no candidates"
                failures.append(f"empty:{reason}")
                logger.warning("Gemini model %s returned no text (%s); trying next model", model, reason)
                continue
            if model != self.settings.gemini_model:
                logger.info("Gemini request served by fallback model %s", model)
            return text
        raise LLMUnavailable(
            f"All Gemini models failed ({', '.join(failures)})",
            quota_exhausted=bool(failures) and all(f == "429" for f in failures),
        )

    def _post_gemini(self, url: str, body: dict[str, Any], model: str) -> httpx.Response | None:
        """POST with one quick retry on 503 ("high demand", usually momentary).

        Returns None on timeouts/connection errors so the caller moves on to the next model.
        """
        for attempt in range(2):
            try:
                response = self._http.post(url, json=body, headers={"x-goog-api-key": self.settings.gemini_api_key})
            except httpx.TransportError as exc:
                logger.warning("Gemini model %s failed (%s); trying next model", model, type(exc).__name__)
                return None
            if response.status_code != 503 or attempt == 1:
                return response
            time.sleep(self.retry_delay_seconds)
        return None

    def _openai(self, system: str, prompt: str, images: list[Image.Image], json_mode: bool, temperature: float) -> str:
        content: list[dict[str, Any]] = [{"type": "text", "text": prompt}]
        content += [
            {"type": "image_url", "image_url": {"url": f"data:image/jpeg;base64,{_encode_image(i)}"}} for i in images
        ]
        body: dict[str, Any] = {
            "model": self.settings.openai_model,
            "temperature": temperature,
            "messages": [{"role": "system", "content": system}, {"role": "user", "content": content}],
        }
        if json_mode:
            body["response_format"] = {"type": "json_object"}
        response = self._http.post(
            "https://api.openai.com/v1/chat/completions",
            json=body,
            headers={"Authorization": f"Bearer {self.settings.openai_api_key}"},
        )
        response.raise_for_status()
        return response.json()["choices"][0]["message"]["content"]
