from __future__ import annotations

import base64
from io import BytesIO

import cv2
import numpy as np
from PIL import Image


def decode_base64_image(image_base64: str) -> np.ndarray:
    _, encoded = image_base64.split(",", 1) if "," in image_base64 else ("", image_base64)
    binary = base64.b64decode(encoded)
    image = Image.open(BytesIO(binary)).convert("RGB")
    return cv2.cvtColor(np.array(image), cv2.COLOR_RGB2BGR)


def extract_face_template(image_base64: str) -> list[float]:
    image = decode_base64_image(image_base64)
    gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)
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
        return True
    current = decode_base64_image(current_image_base64)
    previous = decode_base64_image(previous_image_base64)
    current_gray = cv2.cvtColor(cv2.resize(current, (64, 64)), cv2.COLOR_BGR2GRAY)
    previous_gray = cv2.cvtColor(cv2.resize(previous, (64, 64)), cv2.COLOR_BGR2GRAY)
    diff = cv2.absdiff(current_gray, previous_gray)
    return float(diff.mean()) > 2.0
