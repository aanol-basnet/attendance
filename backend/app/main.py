from fastapi import FastAPI, Response
from fastapi.middleware.cors import CORSMiddleware
import httpx
from .routers import faces, attendance

app = FastAPI(title="AI Attendance System", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(faces.router,      prefix="/api/faces",      tags=["Face Registration"])
app.include_router(attendance.router, prefix="/api/attendance", tags=["Attendance"])

# ── Phone Camera Proxy ────────────────────────────────────────────
PHONE_CAMERA_URL = "http://192.168.1.66:8080"

@app.get("/api/camera/frame")
async def get_camera_frame():
    """Proxy endpoint to fetch frame from phone camera (bypasses CORS).
    Returns a 480x270 image with good quality for clear video feed."""
    try:
        async with httpx.AsyncClient(timeout=1.0) as client:
            # Fetch from phone
            resp = await client.get(f"{PHONE_CAMERA_URL}/photo.jpg")
            
            # Resize image - balance between quality and speed
            import cv2
            import numpy as np
            img = cv2.imdecode(np.frombuffer(resp.content, dtype=np.uint8), cv2.IMREAD_COLOR)
            if img is not None:
                # Medium resolution - good quality for face detection
                img_small = cv2.resize(img, (480, 270))
                # Good JPEG quality
                _, encoded = cv2.imencode('.jpg', img_small, [cv2.IMWRITE_JPEG_QUALITY, 75])
                return Response(content=encoded.tobytes(), media_type="image/jpeg")
            
            return Response(content=resp.content, media_type="image/jpeg")
    except Exception as e:
        return Response(content=str(e).encode(), status_code=503, media_type="text/plain")

@app.get("/")
def root():
    return {"status": "ok", "message": "Attendance API running"}
