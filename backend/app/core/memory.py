"""Keep resident memory flat on small hosts (Render free plan: 512 MB).

With glibc's defaults, the large buffers Pillow and numpy free after each inspection stay
inside the process, so memory ratchets up request by request until the host kills it.
`configure` makes large allocations go straight to the OS (and back on free) and limits
per-thread heaps; `release` hands back whatever is left after heavy work.
No-ops where glibc isn't available (Windows, macOS, musl).
"""

from __future__ import annotations

import ctypes
import logging

logger = logging.getLogger(__name__)

_M_MMAP_THRESHOLD = -3
_M_ARENA_MAX = -8

try:
    _libc = ctypes.CDLL("libc.so.6")
    _libc.mallopt.argtypes = [ctypes.c_int, ctypes.c_int]
    _libc.malloc_trim.argtypes = [ctypes.c_size_t]
except (OSError, AttributeError):
    _libc = None


def configure() -> None:
    if _libc is None:
        return
    _libc.mallopt(_M_MMAP_THRESHOLD, 1 << 20)  # >= 1 MB: mmap, returned to the OS on free
    _libc.mallopt(_M_ARENA_MAX, 2)
    logger.debug("glibc malloc tuned for low memory")


def release() -> None:
    if _libc is not None:
        _libc.malloc_trim(0)
