"""
Face Recognition Service
Uses InsightFace with Buffalo_L model — fast and accurate face recognition.
"""
import json
import numpy as np
import cv2
from pathlib import Path
from insightface.app import FaceAnalysis

FACES_DIR = Path(__file__).parent.parent.parent / "data" / "faces"
DB_FILE   = FACES_DIR / "db.json"

# Initialize InsightFace (downloads models on first run)
_face_app = None

def _get_face_app():
    global _face_app
    if _face_app is None:
        _face_app = FaceAnalysis(providers=['CPUExecutionProvider'])
        _face_app.prepare(ctx_id=0, det_size=(640, 640))
    return _face_app

# ── DB helpers ─────────────────────────────────────────────────────
def _load_db() -> dict:
    if DB_FILE.exists():
        with open(DB_FILE) as f:
            return json.load(f)
    return {}

def _save_db(db: dict):
    FACES_DIR.mkdir(parents=True, exist_ok=True)
    with open(DB_FILE, "w") as f:
        json.dump(db, f, indent=2)

# ── Image decode helper ────────────────────────────────────────────
def decode_image(image_bytes: bytes) -> np.ndarray:
    if not image_bytes or len(image_bytes) == 0:
        raise ValueError("Empty image data received — camera may not be capturing properly")
    arr = np.frombuffer(image_bytes, dtype=np.uint8)
    img = cv2.imdecode(arr, cv2.IMREAD_COLOR)
    if img is None:
        raise ValueError(f"Could not decode image — invalid JPEG data (received {len(image_bytes)} bytes)")
    return img

# ── Embedding ─────────────────────────────────────────────────────
def get_embedding(img: np.ndarray) -> np.ndarray:
    """Extract 512-d face embedding using InsightFace."""
    app = _get_face_app()
    faces = app.get(img)
    if len(faces) == 0:
        raise ValueError("No face detected in image")
    # Return embedding of largest face (first detected)
    return faces[0].embedding

# ── Registration ──────────────────────────────────────────────────
def register_face(employee_id: str, name: str, dept: str, image_bytes: bytes) -> dict:
    img = decode_image(image_bytes)
    embedding = get_embedding(img)

    db = _load_db()
    db[employee_id] = {
        "employee_id": employee_id,
        "name": name,
        "dept": dept,
        "embedding": embedding.tolist(),
    }
    _save_db(db)
    return {"success": True, "employee_id": employee_id, "name": name}

def delete_face(employee_id: str) -> bool:
    db = _load_db()
    if employee_id not in db:
        return False
    del db[employee_id]
    _save_db(db)
    return True

def list_registered() -> list[dict]:
    db = _load_db()
    return [
        {"employee_id": v["employee_id"], "name": v["name"], "dept": v["dept"]}
        for v in db.values()
    ]

# ── Recognition ───────────────────────────────────────────────────
def cosine_distance(a: list, b: list) -> float:
    a, b = np.array(a), np.array(b)
    return 1 - np.dot(a, b) / (np.linalg.norm(a) * np.linalg.norm(b))

THRESHOLD = 0.4  # InsightFace cosine distance threshold — lower = stricter

def identify_face(image_bytes: bytes) -> dict:
    """Match an image against all registered faces."""
    img = decode_image(image_bytes)
    
    try:
        embedding = get_embedding(img)
    except ValueError as e:
        return {"match": False, "reason": str(e)}

    db = _load_db()
    if not db:
        return {"match": False, "reason": "No faces registered"}

    best_dist = float("inf")
    best_emp  = None

    for emp_id, record in db.items():
        dist = cosine_distance(embedding, record["embedding"])
        if dist < best_dist:
            best_dist = dist
            best_emp  = record

    if best_dist <= THRESHOLD:
        confidence = round((1 - best_dist) * 100, 1)
        return {
            "match":       True,
            "employee_id": best_emp["employee_id"],
            "name":        best_emp["name"],
            "dept":        best_emp["dept"],
            "confidence":  confidence,
            "distance":    round(best_dist, 4),
        }
    else:
        return {
            "match":         False,
            "reason":        "Face not recognised",
            "best_distance": round(best_dist, 4),
        }
