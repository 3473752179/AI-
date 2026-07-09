from __future__ import annotations


def verify_password(username: str, password: str) -> bool:
    return username == "student" and password == "123456"


def compare_face_template(registered_template: list[int], incoming_template: list[int], threshold: int = 24) -> bool:
    distance = sum(abs(left - right) for left, right in zip(registered_template, incoming_template))
    return distance < threshold


def simple_liveness_check(action: str) -> bool:
    return action in {"blink", "nod", "turn_head"}
