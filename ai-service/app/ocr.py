"""Pluggable OCR integration around Tesseract.

Design notes
------------
* Tesseract is optional. Nothing here imports a hard dependency at module load,
  so a missing binary (or a broken Python binding) degrades to a warning.
* Two execution paths are supported:
    1. pytesseract + Pillow when both import cleanly.
    2. the `tesseract` CLI with PNG piped through stdin (no extra Python deps).
* Every recognition returns ``{"text", "error"}`` so the pipeline can record
  per-page OCR failures instead of failing the whole document.
"""
from __future__ import annotations

import io
import os
import shutil
import subprocess
from typing import Optional, Protocol

from . import config

_COMMON_WINDOWS_PATHS = (
    r"C:\Program Files\Tesseract-OCR\tesseract.exe",
    r"C:\Program Files (x86)\Tesseract-OCR\tesseract.exe",
)


class OcrEngine(Protocol):
    name: str

    def available(self) -> bool: ...

    def recognize(self, image_bytes: bytes, language: str = "eng") -> dict: ...


class TesseractOcrEngine:
    """Tesseract via pytesseract, falling back to the command line."""

    name = "tesseract"

    def __init__(self) -> None:
        self._checked = False
        self._binary: Optional[str] = None
        self._python_bindings = False
        self._load_error: Optional[str] = None

    # -- discovery ---------------------------------------------------------
    def _find_binary(self) -> Optional[str]:
        if config.OCR_TESSERACT_CMD and os.path.exists(config.OCR_TESSERACT_CMD):
            return config.OCR_TESSERACT_CMD
        found = shutil.which("tesseract")
        if found:
            return found
        for candidate in _COMMON_WINDOWS_PATHS:
            if os.path.exists(candidate):
                return candidate
        return None

    def _load(self) -> None:
        if self._checked:
            return
        self._checked = True
        self._binary = self._find_binary()
        try:
            import pytesseract  # noqa: F401,WPS433 - optional dependency
            from PIL import Image  # noqa: F401,WPS433

            self._python_bindings = True
        except Exception as exc:  # noqa: BLE001 - optional/broken install
            self._python_bindings = False
            self._load_error = str(exc)

    # -- public api --------------------------------------------------------
    def available(self) -> bool:
        self._load()
        if self._binary:
            return True
        self._load_error = self._load_error or "tesseract binary not found"
        return False

    def unavailable_reason(self) -> str:
        self._load()
        if self._binary:
            return ""
        if self._load_error:
            return f"Tesseract is unavailable ({self._load_error})"
        return "Tesseract binary not found"

    def recognize(self, image_bytes: bytes, language: str = "eng") -> dict:
        self._load()
        if not self._binary:
            return {"text": "", "error": self.unavailable_reason(), "engine": "unavailable"}

        if self._python_bindings:
            try:
                import pytesseract
                from PIL import Image

                pytesseract.pytesseract.tesseract_cmd = self._binary
                image = Image.open(io.BytesIO(image_bytes))
                text = pytesseract.image_to_string(image, lang=language) or ""
                return {"text": text, "error": None, "engine": "pytesseract"}
            except Exception as exc:  # noqa: BLE001 - fall back to CLI
                self._python_bindings = False
                self._load_error = str(exc)

        return self._recognize_cli(image_bytes, language)

    def _recognize_cli(self, image_bytes: bytes, language: str) -> dict:
        command = [self._binary, "stdin", "stdout", "-l", language]
        try:
            completed = subprocess.run(  # noqa: S603 - fixed binary, no shell
                command,
                input=image_bytes,
                stdout=subprocess.PIPE,
                stderr=subprocess.PIPE,
                timeout=config.OCR_TIMEOUT_SECONDS,
                check=False,
            )
        except subprocess.TimeoutExpired:
            return {"text": "", "error": "OCR timed out", "engine": "tesseract-cli"}
        except OSError as exc:
            return {"text": "", "error": f"OCR failed to start: {exc}", "engine": "tesseract-cli"}

        if completed.returncode != 0:
            detail = (completed.stderr or b"").decode("utf-8", "ignore").strip()[:200]
            return {
                "text": "",
                "error": f"Tesseract exited with {completed.returncode}{': ' + detail if detail else ''}",
                "engine": "tesseract-cli",
            }

        return {
            "text": completed.stdout.decode("utf-8", "ignore"),
            "error": None,
            "engine": "tesseract-cli",
        }

    def describe(self) -> dict:
        self._load()
        return {
            "engine": self.name,
            "available": bool(self._binary),
            "binary": self._binary or "",
            "pythonBindings": self._python_bindings,
            "reason": self.unavailable_reason(),
            "languages": self.languages(),
        }

    def languages(self) -> list:
        if not self._binary:
            return []
        try:
            completed = subprocess.run(  # noqa: S603
                [self._binary, "--list-langs"],
                stdout=subprocess.PIPE,
                stderr=subprocess.DEVNULL,
                timeout=10,
                check=False,
            )
            lines = completed.stdout.decode("utf-8", "ignore").splitlines()
            return [line.strip() for line in lines[1:] if line.strip()]
        except Exception:  # noqa: BLE001
            return []


_engine: Optional[TesseractOcrEngine] = None


def get_ocr_engine() -> Optional[OcrEngine]:
    global _engine
    if _engine is None:
        _engine = TesseractOcrEngine()
    return _engine if _engine.available() else None


def ocr_status() -> dict:
    global _engine
    if _engine is None:
        _engine = TesseractOcrEngine()
    return _engine.describe()
