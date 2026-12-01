"""Internal document-processing endpoints (called by the Node.js API only)."""
from fastapi import APIRouter, File, Form, Header, HTTPException, UploadFile
from fastapi.concurrency import run_in_threadpool

from .. import config
from ..document_processing import (
    DocumentProcessingError,
    DocumentValidationError,
    extract_document,
)
from ..ocr import ocr_status

router = APIRouter(prefix="/api/documents", tags=["documents"])


def _check_internal_key(provided: str | None) -> None:
    if config.INTERNAL_API_KEY and provided != config.INTERNAL_API_KEY:
        raise HTTPException(status_code=401, detail="Invalid internal API key")


@router.get("/capabilities")
def capabilities():
    return {
        "supportedExtensions": list(config.SUPPORTED_EXTENSIONS),
        "maxUploadMb": config.MAX_UPLOAD_MB,
        "pageLevelExtraction": True,
        "processorVersion": config.PROCESSOR_VERSION,
        "structureDetection": True,
        "requirementExtraction": True,
        "maxRequirements": config.MAX_REQUIREMENTS,
        "tables": True,
        "ocr": {
            "enabled": config.OCR_ENABLED,
            "maxPages": config.OCR_MAX_PAGES,
            "language": config.OCR_LANGUAGE,
            **ocr_status(),
        },
    }


@router.post("/extract")
async def extract(
    file: UploadFile = File(...),
    documentId: str | None = Form(default=None),
    x_internal_api_key: str | None = Header(default=None),
):
    _check_internal_key(x_internal_api_key)

    data = await file.read(config.MAX_UPLOAD_BYTES + 1)
    if len(data) > config.MAX_UPLOAD_BYTES:
        raise HTTPException(
            status_code=413,
            detail=f"File exceeds the {config.MAX_UPLOAD_MB} MB limit",
        )

    try:
        result = await run_in_threadpool(
            extract_document, file.filename or "document", data, documentId
        )
    except DocumentValidationError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message) from exc
    except DocumentProcessingError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message) from exc
    except Exception as exc:  # noqa: BLE001 - never leak a stack trace to the client
        raise HTTPException(status_code=500, detail=f"Extraction failed: {exc}") from exc

    return result
