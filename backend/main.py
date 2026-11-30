from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from starlette.middleware.base import BaseHTTPMiddleware
from database import check_db_connection
from config import FRONTEND_URL, UPLOAD_DIR
from routes import auth, upload, analyze, reports
from services.yolo import _get_model

app = FastAPI(
    title="TrustLens AI",
    description="Enterprise AI-powered product condition verification and damage detection platform",
    version="1.1.0",
)

# Custom middleware to guarantee CORS headers on static file uploads
class StaticFilesCorsMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request: Request, call_next):
        response = await call_next(request)
        if request.url.path.startswith("/uploads/"):
            response.headers["Access-Control-Allow-Origin"] = "*"
            response.headers["Access-Control-Allow-Methods"] = "GET, HEAD, OPTIONS"
            response.headers["Access-Control-Allow-Headers"] = "*"
            response.headers["Cross-Origin-Resource-Policy"] = "cross-origin"
            response.headers["Cache-Control"] = "public, max-age=3600"
        return response

app.add_middleware(StaticFilesCorsMiddleware)

# CORS configuration
app.add_middleware(
    CORSMiddleware,
    allow_origins=[FRONTEND_URL, "http://localhost:5173", "http://localhost:3000", "http://127.0.0.1:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Serve uploaded images as static files
app.mount("/uploads", StaticFiles(directory=UPLOAD_DIR), name="uploads")

# Mount routers
app.include_router(auth.router)
app.include_router(upload.router)
app.include_router(analyze.router)
app.include_router(reports.router)


@app.get("/")
def root():
    return {
        "app": "TrustLens AI",
        "version": "1.1.0",
        "docs": "/docs",
        "status": "running",
        "database": "supabase-rest"
    }


@app.get("/health")
def health_check():
    return {"status": "healthy"}


@app.get("/health/db")
def db_health_check():
    """Check database connectivity to Supabase via HTTPS."""
    connected = check_db_connection()
    if connected:
        return {"status": "healthy", "database": "connected", "provider": "supabase", "protocol": "https"}
    return JSONResponse(
        status_code=503,
        content={"status": "unhealthy", "database": "disconnected", "provider": "supabase", "protocol": "https"}
    )


@app.get("/health/model")
def model_health_check():
    """Verify YOLOv8 deep learning model status and loaded classes."""
    try:
        model = _get_model()
        return {
            "status": "ready",
            "model": "YOLOv8",
            "classes": model.names,
            "count": len(model.names),
        }
    except Exception as e:
        return JSONResponse(
            status_code=503,
            content={"status": "error", "detail": f"Model failed to load: {str(e)}"}
        )
