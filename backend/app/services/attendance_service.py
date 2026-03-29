"""
Attendance Log Service
Stores logs as JSON — easy to swap for PostgreSQL in production.
"""
import json
from datetime import datetime, date
from pathlib import Path

LOG_FILE = Path(__file__).parent.parent.parent / "data" / "attendance_log.json"

def _load_log() -> list:
    if LOG_FILE.exists():
        with open(LOG_FILE) as f:
            return json.load(f)
    return []

def _save_log(log: list):
    LOG_FILE.parent.mkdir(parents=True, exist_ok=True)
    with open(LOG_FILE, "w") as f:
        json.dump(log, f, indent=2, default=str)

def record_attendance(employee_id: str, name: str, dept: str, confidence: float) -> dict:
    log   = _load_log()
    now   = datetime.now()
    entry = {
        "id":          len(log) + 1,
        "employee_id": employee_id,
        "name":        name,
        "dept":        dept,
        "confidence":  confidence,
        "date":        now.date().isoformat(),
        "time":        now.strftime("%H:%M:%S"),
        "timestamp":   now.isoformat(),
    }
    log.append(entry)
    _save_log(log)
    return entry

def get_today_log() -> list:
    today = date.today().isoformat()
    return [r for r in _load_log() if r["date"] == today]

def get_all_logs() -> list:
    return _load_log()

def already_checked_in_today(employee_id: str) -> bool:
    today = date.today().isoformat()
    log   = _load_log()
    return any(
        r["employee_id"] == employee_id and r["date"] == today
        for r in log
    )
