"""Runtime configuration for the document-processing and RAG services."""
import os
from pathlib import Path

from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR / ".env")


def _int(name: str, default: int) -> int:
    try:
        return int(os.getenv(name, str(default)))
    except (TypeError, ValueError):
        return default


def _float(name: str, default: float) -> float:
    try:
        return float(os.getenv(name, str(default)))
    except (TypeError, ValueError):
        return default


def _bool(name: str, default: bool = False) -> bool:
    return os.getenv(name, str(default)).strip().lower() in {"1", "true", "yes", "on"}


def _path(name: str, default: str) -> str:
    raw = os.getenv(name, default).strip() or default
    path = Path(raw)
    return str(path if path.is_absolute() else (BASE_DIR / path).resolve())


MAX_UPLOAD_MB = _int("MAX_UPLOAD_MB", _int("UPLOAD_MAX_MB", 25))
MAX_UPLOAD_BYTES = MAX_UPLOAD_MB * 1024 * 1024

# Pages with less extractable text than this are treated as scanned/image-only.
OCR_MIN_TEXT_CHARS = _int("OCR_MIN_TEXT_CHARS", 40)
OCR_ENABLED = _bool("OCR_ENABLED", False)
OCR_LANGUAGE = os.getenv("OCR_LANGUAGE", "eng")
OCR_DPI = _int("OCR_DPI", 200)
# Optional explicit path to the tesseract executable.
OCR_TESSERACT_CMD = os.getenv("OCR_TESSERACT_CMD", "")
OCR_TIMEOUT_SECONDS = _int("OCR_TIMEOUT_SECONDS", 60)
# Safety valve so a 500-page scan cannot run for hours.
OCR_MAX_PAGES = _int("OCR_MAX_PAGES", 50)

# Optional shared secret; when set, Node must send it in x-internal-api-key.
INTERNAL_API_KEY = os.getenv("AI_SERVICE_API_KEY", "")

TEXT_PREVIEW_CHARS = _int("TEXT_PREVIEW_CHARS", 4000)
MAX_PAGES_REPORTED = _int("MAX_PAGES_REPORTED", 1000)

# Document intelligence (Phase 4)
PROCESSOR_VERSION = os.getenv("PROCESSOR_VERSION", "4.0.0")
MAX_REQUIREMENTS = _int("MAX_REQUIREMENTS", 400)
MIN_REQUIREMENT_CHARS = _int("MIN_REQUIREMENT_CHARS", 30)
MAX_SECTION_TITLE_CHARS = _int("MAX_SECTION_TITLE_CHARS", 140)
HEADING_SIZE_RATIO = _float("HEADING_SIZE_RATIO", 1.12)

# ---------------------------------------------------------------------------
# Retrieval-Augmented Generation (Phase 5)
# ---------------------------------------------------------------------------

# Chunking. Sizes are characters: embedding models truncate by token count and
# a 1000-character chunk stays inside every supported model's window.
CHUNK_SIZE = max(200, _int("CHUNK_SIZE", 1000))
CHUNK_OVERLAP = max(0, min(_int("CHUNK_OVERLAP", 150), CHUNK_SIZE // 2))
MIN_CHUNK_CHARS = max(1, _int("MIN_CHUNK_CHARS", 40))
# Upper bound for one document; larger documents are truncated with a warning so
# a single request cannot exhaust memory or the embedding budget.
MAX_DOCUMENT_CHARS = max(10_000, _int("MAX_DOCUMENT_CHARS", 4_000_000))
MAX_CHUNKS_PER_DOCUMENT = max(10, _int("MAX_CHUNKS_PER_DOCUMENT", 2000))

# Embeddings. `local` runs Chroma's bundled all-MiniLM-L6-v2 ONNX model and
# needs no API key; `openai` calls an embedding-capable API; `hash` is a
# deterministic lexical fallback used for tests and air-gapped environments.
EMBEDDING_PROVIDER = os.getenv("EMBEDDING_PROVIDER", "local").strip().lower()
EMBEDDING_MODEL = os.getenv("EMBEDDING_MODEL", "").strip()
EMBEDDING_BATCH_SIZE = max(1, _int("EMBEDDING_BATCH_SIZE", 32))
EMBEDDING_TIMEOUT_SECONDS = _int("EMBEDDING_TIMEOUT_SECONDS", 45)
EMBEDDING_RETRIES = max(0, _int("EMBEDDING_RETRIES", 2))
EMBEDDING_ALLOW_FALLBACK = _bool("EMBEDDING_ALLOW_FALLBACK", False)
EMBEDDING_DIMENSIONS = _int("EMBEDDING_DIMENSIONS", 384)

# Vector store
CHROMA_PERSIST_DIR = _path("CHROMA_PERSIST_DIR", "./chroma_db")
CHROMA_COLLECTION = os.getenv("CHROMA_COLLECTION", "tender_document_chunks")

# Retrieval
RAG_TOP_K = max(1, _int("RAG_TOP_K", 6))
RAG_CANDIDATE_MULTIPLIER = max(1, _int("RAG_CANDIDATE_MULTIPLIER", 4))
RAG_MIN_SCORE = _float("RAG_MIN_SCORE", 0.05)
RAG_HYBRID = _bool("RAG_HYBRID", True)
RAG_MAX_CONTEXT_CHARS = max(1000, _int("RAG_MAX_CONTEXT_CHARS", 9000))
RAG_MAX_HISTORY_MESSAGES = max(0, _int("RAG_MAX_HISTORY_MESSAGES", 8))
RAG_LEXICAL_CANDIDATES = max(50, _int("RAG_LEXICAL_CANDIDATES", 1500))

# LLM
LLM_PROVIDER = os.getenv("LLM_PROVIDER", "groq").strip().lower()
GROQ_API_KEY = os.getenv("GROQ_API_KEY", "").strip()
GROQ_MODEL = os.getenv("GROQ_MODEL", "llama-3.3-70b-versatile").strip()
OPENAI_API_KEY = os.getenv("OPENAI_API_KEY", "").strip()
OPENAI_MODEL = os.getenv("OPENAI_MODEL", "gpt-4o-mini").strip()
LLM_TIMEOUT_SECONDS = _int("LLM_TIMEOUT_SECONDS", 60)
LLM_MAX_TOKENS = _int("LLM_MAX_TOKENS", 1200)
LLM_TEMPERATURE = _float("LLM_TEMPERATURE", 0.1)
LLM_RETRIES = max(0, _int("LLM_RETRIES", 1))

# ---------------------------------------------------------------------------
# Tender risk assessment (Phase 6)
# ---------------------------------------------------------------------------

# Evidence retrieval per category probe.
RISK_TOP_K = max(1, _int("RISK_TOP_K", 10))
RISK_MAX_EVIDENCE_CHUNKS = max(10, _int("RISK_MAX_EVIDENCE_CHUNKS", 80))
RISK_MAX_RISKS_PER_CATEGORY = max(3, _int("RISK_MAX_RISKS_PER_CATEGORY", 12))
RISK_MIN_SCORE = _float("RISK_MIN_SCORE", 0.03)
# Page text is only used to resolve exact page numbers and detect absent topics.
RISK_MAX_PAGE_CHARS = max(100_000, _int("RISK_MAX_PAGE_CHARS", 3_000_000))
RISK_SHORT_SUBMISSION_DAYS = max(1, _int("RISK_SHORT_SUBMISSION_DAYS", 21))
# Optional LLM enrichment of rule findings (still validated against the evidence).
RISK_USE_LLM = _bool("RISK_USE_LLM", True)
RISK_LLM_MAX_FINDINGS = max(1, _int("RISK_LLM_MAX_FINDINGS", 10))

# ---------------------------------------------------------------------------
# Tender compliance matrix (Phase 7)
# ---------------------------------------------------------------------------

# Retrieval probes used only when Phase 4 produced no requirement records.
COMPLIANCE_TOP_K = max(1, _int("COMPLIANCE_TOP_K", 10))
COMPLIANCE_MAX_EVIDENCE_CHUNKS = max(10, _int("COMPLIANCE_MAX_EVIDENCE_CHUNKS", 100))
COMPLIANCE_MIN_SCORE = _float("COMPLIANCE_MIN_SCORE", 0.03)
# Optional LLM rephrasing of explanations; statuses remain deterministic.
COMPLIANCE_USE_LLM = _bool("COMPLIANCE_USE_LLM", True)
COMPLIANCE_LLM_MAX_EXPLANATIONS = max(0, _int("COMPLIANCE_LLM_MAX_EXPLANATIONS", 15))

# ---------------------------------------------------------------------------
# Bid generation (Phase 8)
# ---------------------------------------------------------------------------

# Optional LLM polishing of generated section wording. Grounding checks always run.
BID_USE_LLM = _bool("BID_USE_LLM", True)
BID_LLM_MAX_SECTIONS = max(0, _int("BID_LLM_MAX_SECTIONS", 8))
# Company page text sent to the generator for evidence selection.
BID_MAX_COMPANY_PAGE_CHARS = max(20_000, _int("BID_MAX_COMPANY_PAGE_CHARS", 400_000))
# Tender page text kept for verification of quoted clauses.
BID_MAX_TENDER_PAGE_CHARS = max(50_000, _int("BID_MAX_TENDER_PAGE_CHARS", 1_500_000))
# Retrieval probes used to pull company evidence when documents are indexed.
BID_EVIDENCE_TOP_K = max(1, _int("BID_EVIDENCE_TOP_K", 6))

SUPPORTED_EXTENSIONS = (".pdf", ".docx")
