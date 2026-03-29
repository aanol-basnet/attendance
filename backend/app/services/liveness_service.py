"""
Anti-Spoofing / Liveness Detection Service

Simple motion-based liveness check:
- Compares consecutive frames to detect movement (blink or head turn)
- A static image/photo will have minimal frame-to-frame change
- A live person will have natural micro-movements

This works well with low frame rate cameras since we detect ANY motion,
not specific patterns.
"""
import cv2
import numpy as np
from skimage.feature import local_binary_pattern

# ── Motion Detection Parameters ───────────────────────────────────
MOTION_THRESHOLD = 0.02  # Minimum frame difference to consider as motion
MIN_MOTION_FRAMES = 1    # Minimum frames with motion to pass liveness

# ── Face detection for ROI ────────────────────────────────────────
FACE_CASCADE = cv2.CascadeClassifier(
    cv2.data.haarcascades + "haarcascade_frontalface_default.xml"
)

def decode_image(image_bytes: bytes) -> np.ndarray:
    arr = np.frombuffer(image_bytes, np.uint8)
    img = cv2.imdecode(arr, cv2.IMREAD_COLOR)
    if img is None:
        raise ValueError("Could not decode image")
    return img

def _extract_face_roi(gray: np.ndarray) -> np.ndarray | None:
    """Return the largest detected face ROI, or None."""
    faces = FACE_CASCADE.detectMultiScale(
        gray, scaleFactor=1.1, minNeighbors=5, minSize=(60, 60)
    )
    if len(faces) == 0:
        return None
    x, y, w, h = max(faces, key=lambda r: r[2] * r[3])
    return gray[y:y+h, x:x+w]

def _frame_difference(prev_frame: np.ndarray, curr_frame: np.ndarray) -> float:
    """
    Compute normalized difference between two frames.
    Returns value between 0 (identical) and 1 (completely different).
    """
    if prev_frame is None or curr_frame is None:
        return 0.0
    
    # Resize to same size for comparison
    target_size = (64, 64)
    prev = cv2.resize(prev_frame, target_size)
    curr = cv2.resize(curr_frame, target_size)
    
    # Compute absolute difference
    diff = cv2.absdiff(prev, curr)
    
    # Normalize to 0-1 range
    return float(np.mean(diff) / 255.0)

def _texture_variance(roi: np.ndarray) -> float:
    """
    Compute LBP variance to detect screen/print vs real face.
    Real faces have more complex texture.
    """
    roi_resized = cv2.resize(roi, (64, 64))
    lbp = local_binary_pattern(roi_resized, 8, 1, "uniform")
    n_bins = 10
    hist, _ = np.histogram(lbp.ravel(), bins=n_bins, range=(0, n_bins), density=True)
    return float(np.var(hist))

# ── Public API ────────────────────────────────────────────────────
def check_liveness_motion(
    image_bytes: bytes, 
    prev_frame_data: bytes | None = None
) -> dict:
    """
    Motion-based liveness check.
    Compares current frame with previous frame to detect movement.
    
    Returns: { 
        live: bool, 
        motion_score: float, 
        has_motion: bool,
        prev_frame: bytes (current frame for next comparison)
    }
    """
    try:
        curr_img = decode_image(image_bytes)
        curr_gray = cv2.cvtColor(curr_img, cv2.COLOR_BGR2GRAY)
        
        # Decode previous frame if provided
        prev_gray = None
        if prev_frame_data:
            try:
                prev_img = decode_image(prev_frame_data)
                prev_gray = cv2.cvtColor(prev_img, cv2.COLOR_BGR2GRAY)
            except:
                pass
        
        # Compute motion score
        motion_score = _frame_difference(prev_gray, curr_gray)
        has_motion = motion_score >= MOTION_THRESHOLD
        
        # Also check texture (to catch high-quality prints/screens)
        roi = _extract_face_roi(curr_gray)
        texture_ok = True
        texture_score = 0.0
        
        if roi is not None:
            texture_score = _texture_variance(roi)
            # Very low texture variance = likely spoof
            texture_ok = texture_score >= 0.005
        
        # Live if: has motion OR good texture (real face)
        is_live = has_motion or texture_ok
        
        # Encode current frame for next comparison
        _, encoded = cv2.imencode('.jpg', curr_img, [cv2.IMWRITE_JPEG_QUALITY, 60])
        prev_frame_bytes = encoded.tobytes()
        
        reasons = []
        if not has_motion and not texture_ok:
            reasons.append("No movement detected - possible static image")
        elif not has_motion:
            reasons.append("Please move slightly (blink or turn head)")
        
        return {
            "live": is_live,
            "motion_score": round(motion_score, 6),
            "texture_score": round(texture_score, 6),
            "has_motion": has_motion,
            "texture_ok": texture_ok,
            "prev_frame": prev_frame_bytes,
            "reasons": reasons,
        }
        
    except Exception as e:
        return {
            "live": False,
            "motion_score": 0.0,
            "texture_score": 0.0,
            "has_motion": False,
            "texture_ok": False,
            "prev_frame": None,
            "reasons": [f"Error: {str(e)}"],
        }


def check_full_liveness(
    image_bytes: bytes, 
    prev_frame_data: bytes | None = None,
    blink_confirmed: bool = False
) -> dict:
    """
    Combined liveness check: motion + optional blink confirmation.
    
    For low frame rate cameras: motion OR blink is sufficient.
    """
    motion_result = check_liveness_motion(image_bytes, prev_frame_data)
    
    # Pass if: motion detected OR blink confirmed AND texture OK
    passed = (motion_result["has_motion"] or blink_confirmed) and motion_result["texture_ok"]
    
    reasons = motion_result["reasons"]
    if not motion_result["texture_ok"]:
        reasons.append("Texture analysis failed - possible spoof")
    
    return {
        "live": passed,
        "motion_check": motion_result,
        "blink_confirmed": blink_confirmed,
        "reasons": reasons,
        "prev_frame": motion_result["prev_frame"],
    }
