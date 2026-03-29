from fastapi import APIRouter, UploadFile, File, Form, HTTPException
from ..services import face_service

router = APIRouter()

@router.post("/register")
async def register_face(
    employee_id: str    = Form(...),
    name:        str    = Form(...),
    dept:        str    = Form(...),
    image:       UploadFile = File(...),
):
    """Register a new employee face. Admin only."""
    try:
        image_bytes = await image.read()
        result = face_service.register_face(employee_id, name, dept, image_bytes)
        return result
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))


@router.post("/identify")
async def identify_face(image: UploadFile = File(...)):
    """Identify a face from a webcam frame."""
    try:
        image_bytes = await image.read()
        result = face_service.identify_face(image_bytes)
        return result
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))


@router.get("/registered")
def list_registered():
    """List all registered employees."""
    return face_service.list_registered()


@router.delete("/{employee_id}")
def delete_face(employee_id: str):
    """Remove an employee's face registration."""
    deleted = face_service.delete_face(employee_id)
    if not deleted:
        raise HTTPException(status_code=404, detail="Employee not found")
    return {"success": True, "employee_id": employee_id}
