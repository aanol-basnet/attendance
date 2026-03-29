from fastapi import APIRouter, UploadFile, File, Form, HTTPException
from ..services import liveness_service

router = APIRouter()

@router.post("/check")
async def check_liveness(
    image:           UploadFile = File(...),
    blink_confirmed: bool       = Form(False),
):
    """
    Run full liveness check:
    - LBP texture analysis (server-side)
    - Blink confirmation (tracked client-side, reported here)
    """
    try:
        image_bytes = await image.read()
        result = liveness_service.check_full_liveness(image_bytes, blink_confirmed)
        return result
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))


@router.post("/texture")
async def texture_only(image: UploadFile = File(...)):
    """Texture-only liveness check (debug endpoint)."""
    try:
        image_bytes = await image.read()
        return liveness_service.check_liveness_texture(image_bytes)
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))
