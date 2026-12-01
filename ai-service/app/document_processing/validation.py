"""File validation that does not trust the browser-provided name or MIME type."""
import io
import zipfile
from pathlib import Path

from ..config import MAX_UPLOAD_BYTES, SUPPORTED_EXTENSIONS


class DocumentValidationError(Exception):
    def __init__(self, message: str, status_code: int = 400):
        super().__init__(message)
        self.message = message
        self.status_code = status_code


def _detect_container(data: bytes) -> str:
    if data[:5] == b"%PDF-":
        return "pdf"
    if data[:4] == b"\xd0\xcf\x11\xe0":
        return "doc"
    if data[:4] == b"PK\x03\x04":
        return "zip"
    return "unknown"


def validate_document(filename: str, data: bytes) -> dict:
    """Returns container facts or raises DocumentValidationError."""
    extension = Path(filename or "").suffix.lower()

    if extension not in SUPPORTED_EXTENSIONS:
        raise DocumentValidationError(
            f'Unsupported file type "{extension or "unknown"}". Allowed: PDF, DOCX.'
        )

    if not data:
        raise DocumentValidationError("The uploaded file is empty")

    if len(data) > MAX_UPLOAD_BYTES:
        raise DocumentValidationError(
            f"File exceeds the {MAX_UPLOAD_BYTES // (1024 * 1024)} MB limit", 413
        )

    container = _detect_container(data)
    if container == "doc":
        raise DocumentValidationError(
            "Legacy .doc files are not supported. Save the document as .docx."
        )
    if container == "unknown":
        raise DocumentValidationError("Unrecognised file content. Only PDF and DOCX are accepted.")

    if extension == ".pdf" and container != "pdf":
        raise DocumentValidationError("File content is not a valid PDF document.")
    if extension == ".docx":
        if container != "zip":
            raise DocumentValidationError("File content is not a valid DOCX package.")
        try:
            with zipfile.ZipFile(io.BytesIO(data)) as archive:
                names = set(archive.namelist())
        except zipfile.BadZipFile as exc:
            raise DocumentValidationError("The DOCX package is corrupt.") from exc
        if "word/document.xml" not in names or "[Content_Types].xml" not in names:
            raise DocumentValidationError("The archive is not a Word (.docx) document.")
        return {"extension": extension, "container": "docx", "mimeType":
                "application/vnd.openxmlformats-officedocument.wordprocessingml.document"}

    return {"extension": extension, "container": "pdf", "mimeType": "application/pdf"}
