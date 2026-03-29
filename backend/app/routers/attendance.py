from fastapi import APIRouter, UploadFile, File, HTTPException
from ..services import face_service, attendance_service

router = APIRouter()

@router.post("/checkin")
async def checkin(
    image: UploadFile = File(...),
):
    """
    Attendance check-in pipeline:
    1. Face identification
    2. Duplicate check (already checked in today?)
    3. Log attendance
    """
    image_bytes = await image.read()

    # ── Step 1: Identify ──────────────────────────────────────────
    identity = face_service.identify_face(image_bytes)
    if not identity["match"]:
        raise HTTPException(
            status_code=404,
            detail={
                "step":   "recognition",
                "passed": False,
                "reason": identity.get("reason", "Unknown face"),
            },
        )

    # ── Step 2: Duplicate check ───────────────────────────────────
    emp_id = identity["employee_id"]
    if attendance_service.already_checked_in_today(emp_id):
        return {
            "success":     True,
            "already_in":  True,
            "employee_id": emp_id,
            "name":        identity["name"],
            "dept":        identity["dept"],
            "message":     f"{identity['name']} already checked in today",
        }

    # ── Step 3: Log ───────────────────────────────────────────────
    record = attendance_service.record_attendance(
        emp_id,
        identity["name"],
        identity["dept"],
        identity["confidence"],
    )

    return {
        "success":     True,
        "already_in":  False,
        "employee_id": emp_id,
        "name":        identity["name"],
        "dept":        identity["dept"],
        "confidence":  identity["confidence"],
        "time":        record["time"],
    }


@router.get("/today")
def today_log():
    """Get today's attendance log."""
    return attendance_service.get_today_log()


@router.get("/all")
def all_logs():
    """Get full attendance history."""
    return attendance_service.get_all_logs()
