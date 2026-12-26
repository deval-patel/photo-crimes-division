#!/usr/bin/env python3
"""End-to-end Playwright check for MediaPipe FaceLandmarker blink detection."""

import base64
import json
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright

APP_URL = "http://127.0.0.1:4173"
ROOT = Path(__file__).resolve().parent.parent
FIXTURES = ROOT / "tests" / "fixtures"
OPEN_IMG = FIXTURES / "eyes-open.png"
CLOSED_IMG = FIXTURES / "eyes-closed.png"


def to_data_url(path: Path) -> str:
    if not path.is_file():
        raise FileNotFoundError(f"Missing fixture: {path}")
    encoded = base64.b64encode(path.read_bytes()).decode("ascii")
    return f"data:image/png;base64,{encoded}"


def summarize(result: dict) -> dict:
    faces = result.get("faces") or []
    return {
        "status": result.get("status"),
        "faceCount": len(faces),
        "closedCount": sum(1 for f in faces if f.get("eyesClosed")),
        "faces": [
            {
                "leftBlink": round(float(f.get("leftBlink", 0.0)), 4),
                "rightBlink": round(float(f.get("rightBlink", 0.0)), 4),
                "eyesClosed": bool(f.get("eyesClosed", False)),
                "headCropped": bool(f.get("headCropped", False)),
                "faceLuminance": round(float(f.get("faceLuminance", 0.0)), 1),
            }
            for f in faces
        ],
    }


def main() -> int:
    try:
        open_url = to_data_url(OPEN_IMG)
        closed_url = to_data_url(CLOSED_IMG)
    except FileNotFoundError as exc:
        print(str(exc), file=sys.stderr)
        return 2

    console_errors: list[str] = []

    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        try:
            page = browser.new_page()
            page.on(
                "console",
                lambda msg: console_errors.append(msg.text)
                if msg.type == "error"
                else None,
            )
            page.on("pageerror", lambda err: console_errors.append(str(err)))

            page.goto(APP_URL, wait_until="networkidle", timeout=30000)
            page.wait_for_function(
                "() => typeof window.__pcdRunFaceCheck === 'function'",
                timeout=20000,
            )

            raw_open = page.evaluate(
                "async (url) => await window.__pcdRunFaceCheck(url)", open_url
            )
            raw_closed = page.evaluate(
                "async (url) => await window.__pcdRunFaceCheck(url)", closed_url
            )
        finally:
            browser.close()

    report = {
        "eyes_open": summarize(raw_open or {}),
        "eyes_closed": summarize(raw_closed or {}),
    }
    if console_errors:
        report["console_errors"] = console_errors

    print(json.dumps(report, indent=2))

    errors: list[str] = []
    open_s = report["eyes_open"]
    closed_s = report["eyes_closed"]

    if open_s["status"] != "ok":
        errors.append(f"eyes-open.png detector status was {open_s['status']!r}, expected 'ok'")
    if open_s["faceCount"] < 1:
        errors.append("eyes-open.png expected >= 1 face")
    if open_s["closedCount"] != 0:
        errors.append(f"eyes-open.png expected 0 closed eyes, got {open_s['closedCount']}")

    if closed_s["status"] != "ok":
        errors.append(f"eyes-closed.png detector status was {closed_s['status']!r}, expected 'ok'")
    if closed_s["faceCount"] < 1:
        errors.append("eyes-closed.png expected >= 1 face")
    if closed_s["closedCount"] < 1:
        errors.append(f"eyes-closed.png expected >= 1 closed eye, got {closed_s['closedCount']}")

    if errors:
        for err in errors:
            print(f"FAIL: {err}", file=sys.stderr)
        return 1

    print("PASS: FaceLandmarker blink detection verified on open and closed fixtures.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
