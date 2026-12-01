"""AI microservice: document intelligence (Phase 3/4), RAG (Phase 5) and risk assessment (Phase 6).

Internal-only: reachable from the Node.js server, never from the browser.
"""
from datetime import datetime, timezone

from fastapi import FastAPI

from app import config
from app.ocr import ocr_status
from app.routes.bid import router as bid_router
from app.routes.compliance import router as compliance_router
from app.routes.documents import router as documents_router
from app.routes.rag import router as rag_router
from app.routes.risk import router as risk_router
from bid.engine import bid_capabilities
from compliance.engine import compliance_capabilities
from rag.embeddings import get_embedding_service
from rag.llm import get_llm_service
from rag.vector_store import get_vector_store
from risk.engine import risk_capabilities

app = FastAPI(title="AI Tender Copilot - AI Service", version="0.7.0")
app.include_router(documents_router)
app.include_router(rag_router)
app.include_router(risk_router)
app.include_router(compliance_router)
app.include_router(bid_router)


@app.get("/health")
def health():
    embeddings = get_embedding_service()
    return {
        "status": "ok",
        "service": "ai-service",
        "version": app.version,
        "processorVersion": config.PROCESSOR_VERSION,
        "documentProcessing": {
            "supportedExtensions": list(config.SUPPORTED_EXTENSIONS),
            "maxUploadMb": config.MAX_UPLOAD_MB,
            "pageLevelExtraction": True,
            "structureDetection": True,
            "requirementExtraction": True,
            "ocr": {"enabled": config.OCR_ENABLED, **ocr_status()},
        },
        "rag": {
            "enabled": True,
            "embedding": embeddings.describe(),
            "vectorStore": {"provider": "chromadb", **get_vector_store().healthy()},
            "llm": get_llm_service().describe(),
        },
        "riskAssessment": {
            "enabled": True,
            **{
                key: value
                for key, value in risk_capabilities().items()
                if key in {"ruleCount", "llm", "scoring"}
            },
        },
        "complianceAssessment": {
            "enabled": True,
            **{
                key: value
                for key, value in compliance_capabilities().items()
                if key in {"llm", "scoring"}
            },
        },
        "bidGeneration": {
            "enabled": True,
            **{
                key: value
                for key, value in bid_capabilities().items()
                if key in {"llm", "grounding"}
            },
        },
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }
