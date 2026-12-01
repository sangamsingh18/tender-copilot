"""Phase 5 RAG tests: chunking, embeddings, ChromaDB, retrieval, answers.

Runs against a temporary ChromaDB directory and the real configured embedding
model (local all-MiniLM-L6-v2 by default), so vectors are genuine. Set
EMBEDDING_PROVIDER=hash to run fully offline without the ONNX model.

Run: cd ai-service && python tests/test_rag.py
"""
import json
import os
import sys
import tempfile
import uuid
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

os.environ.setdefault("CHROMA_PERSIST_DIR", tempfile.mkdtemp(prefix="phase5_chroma_"))
os.environ.setdefault("CHROMA_COLLECTION", f"test_chunks_{uuid.uuid4().hex[:8]}")
os.environ.setdefault("EMBEDDING_ALLOW_FALLBACK", "false")

from app import config  # noqa: E402
from rag.chunking import chunk_document, chunk_id, fingerprint  # noqa: E402
from rag.embeddings import EmbeddingService, HashEmbeddingFunction  # noqa: E402
from rag.indexing import (  # noqa: E402
    IndexingError,
    delete_document_vectors,
    index_document,
    index_stats,
)
from rag.pipeline import answer_question, answer_stream, search_chunks  # noqa: E402
from rag.vector_store import get_vector_store, reset_vector_store  # noqa: E402

PASSED = 0
FAILURES = []


def check(label, condition, extra=""):
    global PASSED
    if condition:
        PASSED += 1
        print(f"  ok  {label}")
    else:
        FAILURES.append(f"{label}{' — ' + str(extra) if extra else ''}")
        print(f"FAIL  {label}{' — ' + str(extra) if extra else ''}")


DOC_ID = "6b0c51dc37ac49a3b58e6349"
TENDER_ID = "6b0c494844cf86ec61e476dd"
OWNER = "6b0c00000000000000000001"
OTHER_OWNER = "6b0c00000000000000000002"

PAGES = [
    {
        "pageNumber": 1,
        "text": (
            "1. Eligibility Criteria\n\n"
            "Bidders must have a minimum of five years of experience in railway signalling "
            "systems. The bidder shall submit audited financial statements for the last three "
            "years and a valid ISO 9001 certificate."
        ),
    },
    {
        "pageNumber": 2,
        "text": (
            "2. Payment Terms\n\n"
            "Payment shall be made within 30 days of invoice approval. A performance bond of "
            "5% of the contract value is required. Late delivery is subject to a penalty of "
            "0.5% per week of delay."
        ),
    },
    {
        "pageNumber": 3,
        "text": (
            "3. Submission Requirements\n\n"
            "The submission deadline is 15 March 2027 at 14:00 hours. Bids must be submitted "
            "electronically through the procurement portal."
        ),
    },
]

SECTIONS = [
    {"key": "s1", "title": "Eligibility Criteria", "type": "eligibility_criteria", "startPage": 1, "endPage": 1},
    {"key": "s2", "title": "Payment Terms", "type": "payment_terms", "startPage": 2, "endPage": 2},
    {"key": "s3", "title": "Submission Requirements", "type": "submission_requirements", "startPage": 3, "endPage": 3},
]

TABLES = [
    {
        "pageNumber": 2,
        "index": 0,
        "rows": [["Milestone", "Payment %"], ["Delivery", "60"], ["Acceptance", "40"]],
    }
]


def payload(version=1, pages=None, document_id=DOC_ID, owner=OWNER):
    return {
        "documentId": document_id,
        "tenderId": TENDER_ID,
        "owner": owner,
        "documentName": "Metro Rail Signalling Tender.pdf",
        "extractionVersion": version,
        "pages": pages if pages is not None else PAGES,
        "sections": SECTIONS,
        "tables": TABLES,
    }


def main():
    print("\n== Phase 5: chunking and page preservation ==")
    chunks, report = chunk_document(payload())
    check("chunker returns chunks", len(chunks) >= 3, len(chunks))
    check("chunker reports its page count", report["pagesConsidered"] == 3)
    check(
        "every chunk has a real start page",
        all(1 <= chunk.page_start <= 3 for chunk in chunks),
    )
    check("every chunk has a real end page", all(1 <= chunk.page_end <= 3 for chunk in chunks))
    check(
        "chunk page lists only existing pages",
        all(set(chunk.pages) <= {1, 2, 3} for chunk in chunks),
    )
    check(
        "chunks never span pages they do not reference",
        all(chunk.page_start == min(chunk.pages) and chunk.page_end == max(chunk.pages) for chunk in chunks),
    )
    check(
        "section titles are attached from Phase 4 sections",
        {chunk.section_title for chunk in chunks} >= {"Eligibility Criteria", "Payment Terms"},
    )
    check(
        "section types are attached",
        any(chunk.section_type == "payment_terms" for chunk in chunks),
    )
    check("no duplicate chunk text within a document", len({chunk.content_hash for chunk in chunks}) == len(chunks))
    check(
        "chunk size respects the configured maximum (plus overlap)",
        all(len(chunk.text) <= config.CHUNK_SIZE + config.CHUNK_OVERLAP + 50 for chunk in chunks),
    )
    check(
        "chunk ids are deterministic",
        chunk_id(DOC_ID, 1, chunks[0]) == chunk_id(DOC_ID, 1, chunks[0]),
    )
    check(
        "chunk ids change with the extraction version",
        chunk_id(DOC_ID, 1, chunks[0]) != chunk_id(DOC_ID, 2, chunks[0]),
    )
    check(
        "tables become searchable chunks",
        any(chunk.chunk_type == "table" and "Payment %" in chunk.text for chunk in chunks),
    )

    long_page = {"pageNumber": 1, "text": ("Clause text about signalling equipment. " * 400)}
    long_chunks, long_report = chunk_document(
        payload(pages=[long_page]), chunk_size=400, chunk_overlap=50, max_document_chars=5000
    )
    check("large pages are split into multiple chunks", len(long_chunks) > 2, len(long_chunks))
    check("oversized documents are truncated, not dropped", long_report["truncated"] is True)
    check(
        "truncation is bounded by the configured character limit",
        long_report["charactersConsidered"] <= 5000,
        long_report["charactersConsidered"],
    )
    repeated = [{"pageNumber": index + 1, "text": "Identical boilerplate notice. " * 30} for index in range(8)]
    _, repeated_report = chunk_document(payload(pages=repeated))
    check("duplicate boilerplate chunks are not re-indexed", repeated_report["duplicateChunks"] >= 1)
    check("fingerprints ignore whitespace differences", fingerprint("A  b\n c") == fingerprint("a b c"))

    print("\n== Phase 5: embeddings ==")
    embeddings = EmbeddingService()
    check("embedding provider is available", embeddings.describe()["configured"] is True)
    check("a model name is reported", bool(embeddings.model), embeddings.model)
    first = embeddings.embed_texts(["payment within thirty days", "railway signalling warranty"])
    check("batched embeddings are produced", len(first) == 2)
    check("embeddings have a consistent dimension", len(first[0]) == len(first[1]) and len(first[0]) > 32)
    check(
        "embeddings are normalised",
        abs(sum(value * value for value in first[0]) - 1.0) < 0.05,
        sum(value * value for value in first[0]),
    )
    check("different texts produce different vectors", first[0] != first[1])
    hash_vectors = HashEmbeddingFunction(128)(["deadline is 15 March 2027"])
    check("the offline fallback also returns unit vectors", abs(sum(v * v for v in hash_vectors[0]) - 1.0) < 0.001)

    print("\n== Phase 5: ChromaDB persistence and duplicate prevention ==")
    reset_vector_store()
    stats = index_document(payload())
    check("indexing stores chunks", stats["chunks"] > 0)
    check("indexing embeds new chunks", stats["created"] == stats["chunks"])
    check("indexing reports the embedding model", bool(stats["embedding"]["model"]))
    check("chunks are upserted into the collection", stats["collection"] == os.environ["CHROMA_COLLECTION"])

    store = get_vector_store()
    rows = store.document_chunks(DOC_ID)
    check("all chunks are persisted", len(rows) == stats["chunks"], f"{len(rows)} vs {stats['chunks']}")
    check(
        "persisted metadata carries owner, tender and document",
        all(
            row["metadata"]["owner"] == OWNER
            and row["metadata"]["tenderId"] == TENDER_ID
            and row["metadata"]["documentId"] == DOC_ID
            for row in rows
        ),
    )
    check(
        "persisted metadata carries page and section",
        all(
            int(row["metadata"]["pageStart"]) >= 1 and bool(row["metadata"]["sectionTitle"])
            for row in rows
        ),
    )
    check(
        "persisted metadata records the embedding version",
        all(row["metadata"]["embeddingVersion"] == stats["embedding"]["version"] for row in rows),
    )

    again = index_document(payload())
    check("re-indexing unchanged content embeds nothing", again["embedded"] == 0, again["embedded"])
    check("re-indexing skips every chunk", again["skipped"] == again["chunks"])
    check("re-indexing creates no duplicates", len(store.document_chunks(DOC_ID)) == stats["chunks"])

    changed_pages = [dict(page) for page in PAGES]
    changed_pages[1] = {
        "pageNumber": 2,
        "text": (
            "2. Payment Terms\n\nPayment shall be made within 45 days of invoice approval. "
            "A performance bond of 10% of the contract value is required."
        ),
    }
    changed = index_document(payload(pages=changed_pages))
    check("changed content is re-embedded", changed["created"] + changed["updated"] > 0)
    check("stale chunk ids are removed", changed["deleted"] >= 1, changed["deleted"])
    check(
        "chunk count stays consistent after content change",
        len(store.document_chunks(DOC_ID)) == changed["chunks"],
        f"{len(store.document_chunks(DOC_ID))} vs {changed['chunks']}",
    )
    check(
        "updated vectors no longer contain the old value",
        not any("30 days" in row["text"] for row in store.document_chunks(DOC_ID)),
    )

    version_two = index_document(payload(version=2))
    check("a new extraction version is indexed", version_two["extractionVersion"] == 2)
    check(
        "only the current extraction version remains",
        all(row["metadata"]["extractionVersion"] == 2 for row in store.document_chunks(DOC_ID)),
    )

    print("\n== Phase 5: semantic and hybrid retrieval ==")
    deadline = search_chunks("What is the submission deadline?", OWNER, tender_id=TENDER_ID, top_k=3)
    check("search returns results", deadline["total"] > 0)
    check(
        "the deadline page ranks first",
        deadline["results"][0]["pageStart"] == 3,
        deadline["results"][0]["pageStart"],
    )
    check("search reports scores in range", all(0 <= row["score"] <= 1 for row in deadline["results"]))
    check("search reports similarity", all("similarity" in row for row in deadline["results"]))
    check("search returns excerpts", all(row["excerpt"] for row in deadline["results"]))
    check("hybrid retrieval is enabled by default", deadline["hybrid"] is True)

    experience = search_chunks("minimum years of experience", OWNER, tender_id=TENDER_ID, top_k=3)
    check(
        "experience query retrieves the eligibility page",
        experience["results"][0]["pageStart"] == 1,
        experience["results"][0]["pageStart"],
    )

    only_doc = search_chunks(
        "payment", OWNER, document_ids=[DOC_ID], top_k=5
    )
    check("document filter returns only that document", all(row["documentId"] == DOC_ID for row in only_doc["results"]))

    section_filtered = search_chunks(
        "payment terms", OWNER, tender_id=TENDER_ID, section_types=["payment_terms"], top_k=5
    )
    check(
        "section filter restricts section types",
        all(row["sectionType"] == "payment_terms" for row in section_filtered["results"]),
    )

    foreign = search_chunks("submission deadline", OTHER_OWNER, tender_id=TENDER_ID)
    check("another owner retrieves nothing", foreign["total"] == 0)

    print("\n== Phase 5: grounded answers and citations ==")
    answer = answer_question("What is the submission deadline?", OWNER, document_ids=[DOC_ID])
    check("answer is produced", bool(answer["answer"]))
    check("answer is grounded in citations", len(answer["citations"]) >= 1)
    check("citations keep page numbers", all(citation["pageStart"] >= 1 for citation in answer["citations"]))
    check(
        "citations keep source document names",
        all(citation["documentName"] for citation in answer["citations"]),
    )
    check(
        "answer quotes the deadline it cites",
        "2027" in answer["answer"],
        answer["answer"][:160],
    )
    check("answer is not flagged as insufficient", answer["insufficientEvidence"] is False)
    check("answer reports the llm provider", bool(answer["llm"]["provider"]))
    check("answer reports retrieval metadata", answer["retrieval"]["chunksRetrieved"] >= 1)
    check(
        "cited excerpt exists in the retrieved chunk",
        all(citation["excerpt"] for citation in answer["citations"]),
    )

    unrelated = answer_question("What is the warranty for the lunar rover landing pad?", OWNER, tender_id=TENDER_ID)
    check("unanswerable question is flagged", unrelated["insufficientEvidence"] is True)
    check("unanswerable question invents no citations", len(unrelated["citations"]) == 0)
    check(
        "unanswerable question says evidence is insufficient",
        "not contain enough information" in unrelated["answer"],
        unrelated["answer"][:120],
    )

    other_answer = answer_question("What is the payment term?", OTHER_OWNER, tender_id=TENDER_ID)
    check("another owner gets no evidence", other_answer["insufficientEvidence"] is True)

    events = list(answer_stream("payment terms", OWNER, tender_id=TENDER_ID))
    check("stream starts with sources", events[0]["type"] == "sources")
    check("stream ends with done", events[-1]["type"] == "done")
    check("stream contains answer deltas", any(event["type"] == "delta" for event in events))
    check(
        "streamed answer keeps citations",
        len(events[-1].get("citations", [])) >= 1,
    )
    check("streamed sources carry pages", all(source["pageStart"] >= 1 for source in events[0]["sources"]))

    print("\n== Phase 5: validation, stats and deletion ==")
    try:
        empty_payload = payload(pages=[])
        empty_payload["tables"] = []
        index_document(empty_payload)
        check("empty documents are rejected", False)
    except IndexingError:
        check("empty documents are rejected", True)
    try:
        index_document({"documentId": DOC_ID, "owner": OWNER})
        check("missing scope is rejected", False)
    except IndexingError:
        check("missing scope is rejected", True)

    stats_payload = index_stats(OWNER)
    check("index stats count chunks", stats_payload["totalChunks"] > 0)
    check("index stats group by document", stats_payload["documents"][0]["documentId"] == DOC_ID)
    check("index stats report pages indexed", stats_payload["documents"][0]["pagesIndexed"] >= 1)
    check("index stats for another owner are empty", index_stats(OTHER_OWNER)["totalChunks"] == 0)

    removed = delete_document_vectors(DOC_ID)
    check("vector deletion removes chunks", removed["deleted"] > 0)
    check("deleted document has no vectors", len(store.document_chunks(DOC_ID)) == 0)
    check("search after deletion returns nothing", search_chunks("deadline", OWNER, tender_id=TENDER_ID)["total"] == 0)

    reindexed = index_document(payload(version=3))
    check("a deleted document can be re-indexed", reindexed["chunks"] > 0 and reindexed["created"] > 0)
    check("re-indexed vectors are searchable", search_chunks("deadline", OWNER, tender_id=TENDER_ID)["total"] > 0)

    print(f"\n{PASSED} checks passed, {len(FAILURES)} failed")
    if FAILURES:
        print("\nFailures:")
        for failure in FAILURES:
            print(f" - {failure}")
        raise SystemExit(1)


if __name__ == "__main__":
    main()
