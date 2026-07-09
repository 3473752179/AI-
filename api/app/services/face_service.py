from __future__ import annotations

import base64
from io import BytesIO

import cv2
import numpy as np
from PIL import Image

FACE_CASCADE = cv2.CascadeClassifier(cv2.data.haarcascades + "haarcascade_frontalface_default.xml")
EYE_CASCADE = cv2.CascadeClassifier(cv2.data.haarcascades + "haarcascade_eye.xml")


def decode_base64_image(image_base64: str) -> np.ndarray:
    _, encoded = image_base64.split(",", 1) if "," in image_base64 else ("", image_base64)
    binary = base64.b64decode(encoded)
    image = Image.open(BytesIO(binary)).convert("RGB")
    return cv2.cvtColor(np.array(image), cv2.COLOR_RGB2BGR)


def detect_primary_face(gray_image: np.ndarray) -> tuple[int, int, int, int] | None:
    faces = FACE_CASCADE.detectMultiScale(gray_image, scaleFactor=1.1, minNeighbors=5, minSize=(80, 80))
    if len(faces) == 0:
        return None
    return max(faces, key=lambda item: item[2] * item[3])


def analyze_face_frame(image_base64: str) -> dict[str, float] | None:
    image = decode_base64_image(image_base64)
    gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)
    face_box = detect_primary_face(gray)
    if face_box is None:
        return None

    x, y, w, h = face_box
    face_region = gray[y : y + h, x : x + w]
    eyes = EYE_CASCADE.detectMultiScale(face_region, scaleFactor=1.1, minNeighbors=5, minSize=(12, 12))
    sharpness = float(cv2.Laplacian(face_region, cv2.CV_64F).var())

    return {
        "x": float(x),
        "y": float(y),
        "w": float(w),
        "h": float(h),
        "eyes": float(len(eyes)),
        "sharpness": sharpness,
    }


def extract_face_template(image_base64: str) -> list[float]:
    image = decode_base64_image(image_base64)
    gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)
    face_box = detect_primary_face(gray)
    if face_box is not None:
        x, y, w, h = face_box
        gray = gray[y : y + h, x : x + w]
    resized = cv2.resize(gray, (32, 32))
    normalized = resized.astype("float32") / 255.0
    return normalized.flatten().round(6).tolist()


def compare_face_templates(left: list[float], right: list[float]) -> float:
    left_vector = np.array(left, dtype="float32")
    right_vector = np.array(right, dtype="float32")
    if left_vector.size != right_vector.size:
        return 1e9
    return float(np.linalg.norm(left_vector - right_vector))


def simple_liveness_from_frames(current_image_base64: str, previous_image_base64: str | None) -> bool:
    if previous_image_base64 is None:
        return False
    current = decode_base64_image(current_image_base64)
    previous = decode_base64_image(previous_image_base64)
    current_gray = cv2.cvtColor(cv2.resize(current, (64, 64)), cv2.COLOR_BGR2GRAY)
    previous_gray = cv2.cvtColor(cv2.resize(previous, (64, 64)), cv2.COLOR_BGR2GRAY)
    diff = cv2.absdiff(current_gray, previous_gray)
    current_info = analyze_face_frame(current_image_base64)
    previous_info = analyze_face_frame(previous_image_base64)
    if current_info is None or previous_info is None:
        return False

    if min(current_info["sharpness"], previous_info["sharpness"]) < 35.0:
        return False

    previous_center_x = previous_info["x"] + previous_info["w"] / 2
    previous_center_y = previous_info["y"] + previous_info["h"] / 2
    current_center_x = current_info["x"] + current_info["w"] / 2
    current_center_y = current_info["y"] + current_info["h"] / 2
    average_face_size = max((previous_info["w"] + current_info["w"]) / 2, 1.0)
    center_shift = float(np.hypot(current_center_x - previous_center_x, current_center_y - previous_center_y) / average_face_size)
    scale_ratio = current_info["w"] / max(previous_info["w"], 1.0)
    blink_detected = (
        (previous_info["eyes"] >= 2 and current_info["eyes"] <= 1)
        or (current_info["eyes"] >= 2 and previous_info["eyes"] <= 1)
    )
    natural_motion_detected = float(diff.mean()) > 1.8 and 0.005 <= center_shift <= 0.03 and 0.92 <= scale_ratio <= 1.08
    passed = float(diff.mean()) > 1.5 and center_shift < 0.12 and 0.85 <= scale_ratio <= 1.15 and (
        blink_detected or natural_motion_detected
    )
    return passed
