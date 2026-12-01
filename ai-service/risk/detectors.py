"""Clause detection and evidence extraction.

Detection runs over the retrieved chunks, so every finding is grounded in text
that is actually present in the indexed tender. The original pages (when the
Node API supplies them) are used only to resolve the exact page number of a
matched sentence and to check for topics that are genuinely absent.
"""
from __future__ import annotations

import hashlib
import re
from datetime import date
from typing import Any

from .scoring import adjust_risk, amount_in, primary_number, severity_for
from .taxonomy import MISSING_INFORMATION_TOPICS, Rule

_SENTENCE_SPLIT = re.compile(r"(?<=[.!?;])\s+(?=[A-Z0-9(\"'])")
_WHITESPACE = re.compile(r"\s+")
_MONTHS = (
    "january|february|march|april|may|june|july|august|september|october|november|december"
    "|jan|feb|mar|apr|jun|jul|aug|sep|sept|oct|nov|dec"
)
_LONG_DATE = re.compile(rf"\b(\d{{1,2}})\s+({_MONTHS})\.?\s+(\d{{4}})\b", re.I)
_SHORT_DATE = re.compile(r"\b(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})\b")
_DEADLINE_HINT = re.compile(r"\b(?:deadline|due\s+date|last\s+date|submission\s+date|closing\s+date)\b", re.I)

# Tender prose often spells numbers out ("five years of experience"). Patterns and
# numeric modifiers work on a digitised probe, while the finding quotes the
# original sentence unchanged.
_NUMBER_WORDS = {
    "one": 1, "two": 2, "three": 3, "four": 4, "five": 5, "six": 6, "seven": 7,
    "eight": 8, "nine": 9, "ten": 10, "eleven": 11, "twelve": 12, "fifteen": 15,
    "eighteen": 18, "twenty": 20, "twenty-four": 24, "thirty": 30, "forty": 40,
    "forty-five": 45, "sixty": 60, "ninety": 90, "hundred": 100,
}
_NUMBER_WORD_RE = re.compile(
    r"\b(" + "|".join(sorted((re.escape(word) for word in _NUMBER_WORDS), key=len, reverse=True)) + r")\b",
    re.I,
)


def digitise_numbers(text: str) -> str:
    return _NUMBER_WORD_RE.sub(lambda match: str(_NUMBER_WORDS[match.group(1).lower()]), text or "")


def normalise(text: str) -> str:
    return _WHITESPACE.sub(" ", (text or "").strip().lower())


def split_sentences(text: str) -> list[str]:
    """Splits page text into clauses, treating line breaks as boundaries.

    Section headings sit on their own line in extracted text; keeping them out
    of the following sentence makes the quoted evidence start at the clause.
    """
    sentences: list[str] = []
    for line in re.split(r"[\r\n]+", text or ""):
        cleaned = _WHITESPACE.sub(" ", line).strip()
        if not cleaned:
            continue
        for part in _SENTENCE_SPLIT.split(cleaned):
            candidate = part.strip()
            if len(candidate) >= 15:
                sentences.append(candidate)
    return sentences


def fingerprint(text: str) -> str:
    return hashlib.sha1(normalise(text).encode("utf-8")).hexdigest()[:16]


class PageIndex:
    """Resolves the page number of a matched sentence inside its document."""

    def __init__(self, pages: list[dict[str, Any]] | None = None) -> None:
        self._pages: dict[str, list[tuple[int, str]]] = {}
        for page in pages or []:
            document_id = str(page.get("documentId") or "")
            text = normalise(page.get("text") or "")
            if not document_id or not text:
                continue
            self._pages.setdefault(document_id, []).append(
                (int(page.get("pageNumber") or 1), text)
            )

    def has_pages(self) -> bool:
        return bool(self._pages)

    def quote(self, document_id: str, sentence: str) -> str:
        """Returns the sentence as stored on the page.

        Indexed chunks render table rows with " | " separators while the stored
        page text keeps the cells on separate lines. Quoting the space-joined
        row keeps the evidence verbatim after whitespace normalisation.
        """
        if " | " not in sentence:
            return sentence
        joined = " ".join(part.strip() for part in sentence.split(" | ") if part.strip())
        needle = normalise(joined)
        for _page_number, text in self._pages.get(str(document_id)) or []:
            if needle and needle in text:
                return joined
        return sentence

    def page_for(self, document_id: str, sentence: str, fallback: int) -> int:
        needle = normalise(sentence)
        if not needle:
            return fallback
        candidates = self._pages.get(str(document_id)) or []
        if not candidates:
            return fallback
        # Prefer an exact (normalised) containment match, longest sentence first.
        for page_number, text in candidates:
            if needle in text:
                return page_number
        # A sentence may have been split differently; try a trimmed prefix.
        prefix = needle[:120]
        for page_number, text in candidates:
            if prefix and prefix in text:
                return page_number
        return fallback

    def text(self) -> str:
        return " ".join(text for pages in self._pages.values() for _, text in pages)


def _evidence(
    chunk: dict[str, Any], sentence: str, page: int, document_name: str
) -> dict[str, Any]:
    return {
        "documentId": str(chunk.get("documentId") or ""),
        "documentName": document_name or chunk.get("documentName") or "Document",
        "page": page,
        "pageStart": int(chunk.get("pageStart") or page),
        "pageEnd": int(chunk.get("pageEnd") or page),
        "sectionTitle": chunk.get("sectionTitle") or "",
        "sectionType": chunk.get("sectionType") or "other",
        "chunkId": chunk.get("chunkId") or "",
        "text": sentence[:2000],
    }


def detect_rule_findings(
    chunks: list[dict[str, Any]],
    rules: tuple[Rule, ...],
    context: dict[str, Any],
    page_index: PageIndex,
) -> tuple[list[dict[str, Any]], dict[str, int]]:
    """Matches every rule against retrieved sentences, de-duplicating per clause."""
    found: dict[tuple[str, str, int], dict[str, Any]] = {}
    stats = {"sentencesScanned": 0, "rawMatches": 0, "duplicatesCollapsed": 0}

    for chunk in chunks:
        document_id = str(chunk.get("documentId") or "")
        document_name = chunk.get("documentName") or "Document"
        fallback_page = int(chunk.get("pageStart") or 1)
        for sentence in split_sentences(chunk.get("text") or ""):
            stats["sentencesScanned"] += 1
            probe = digitise_numbers(sentence)
            for rule in rules:
                if not any(re.search(pattern, probe, re.I) for pattern in rule.patterns):
                    continue
                if rule.require_any and not any(
                    term.lower() in sentence.lower() for term in rule.require_any
                ):
                    continue

                number = primary_number(rule, probe)
                if rule.min_number is not None:
                    if number is None or number < rule.min_number:
                        continue
                if rule.max_number is not None:
                    if number is None or number > rule.max_number:
                        continue

                score, factors, confidence = adjust_risk(rule, probe, context)

                # A short submission window is measured from the tender dates,
                # not from a single sentence; the engine adds it separately.
                if rule.key == "short_submission_window":
                    continue

                page = page_index.page_for(document_id, sentence, fallback_page)
                quote = page_index.quote(document_id, sentence)
                key = (rule.key, document_id, page)
                stats["rawMatches"] += 1
                if key in found:
                    existing = found[key]
                    if score > existing["riskScore"] or len(sentence) > len(existing["sourceText"]):
                        stats["duplicatesCollapsed"] += 1
                        found[key] = _finding(rule, quote, chunk, page, score, factors, confidence, document_name)
                    else:
                        stats["duplicatesCollapsed"] += 1
                    continue

                found[key] = _finding(
                    rule, quote, chunk, page, score, factors, confidence, document_name
                )

    return list(found.values()), stats


def _finding(
    rule: Rule,
    sentence: str,
    chunk: dict[str, Any],
    page: int,
    score: int,
    factors: list[str],
    confidence: float,
    document_name: str,
) -> dict[str, Any]:
    evidence = _evidence(chunk, sentence, page, document_name)
    return {
        "ruleKey": rule.key,
        "category": rule.category,
        "title": rule.title,
        "description": rule.description,
        "severity": severity_for(score),
        "riskScore": score,
        "whyItMatters": rule.why,
        "impact": rule.impact,
        "mitigation": rule.mitigation,
        "sourceText": sentence[:2000],
        "sourceDocumentId": evidence["documentId"],
        "sourceDocumentName": evidence["documentName"],
        "sourcePage": page,
        "sourceChunkId": evidence["chunkId"],
        "sectionTitle": evidence["sectionTitle"],
        "confidence": round(confidence, 2),
        "reviewStatus": "needs_review" if confidence < 0.5 else "pending",
        "aiReasoning": (
            f"Rule '{rule.key}' matched this clause. " + "; ".join(factors) + "."
        )[:1200],
        "evidence": [evidence],
        "dedupeKey": f"{rule.key}:{fingerprint(sentence)}",
        "source": "rules",
    }


def _parse_date(sentence: str) -> str | None:
    match = _LONG_DATE.search(sentence)
    if match:
        day, month, year = match.groups()
        return f"{day} {month.title()} {year}"
    match = _SHORT_DATE.search(sentence)
    if match:
        first, second, year = match.groups()
        return f"{first}/{second}/{year}"
    return None


def detect_conflicting_deadlines(
    chunks: list[dict[str, Any]],
    page_index: PageIndex,
) -> dict[str, Any] | None:
    """Finds two or more different submission deadlines in the analysed text."""
    seen: dict[str, dict[str, Any]] = {}
    for chunk in chunks:
        document_id = str(chunk.get("documentId") or "")
        fallback_page = int(chunk.get("pageStart") or 1)
        for sentence in split_sentences(chunk.get("text") or ""):
            if not _DEADLINE_HINT.search(sentence):
                continue
            parsed = _parse_date(sentence)
            if not parsed:
                continue
            key = normalise(parsed)
            if key in seen:
                continue
            page = page_index.page_for(document_id, sentence, fallback_page)
            seen[key] = _evidence(
                chunk, sentence, page, chunk.get("documentName") or "Document"
            )

    if len(seen) < 2:
        return None

    values = list(seen.values())[:4]
    labels = list(seen.keys())
    readable = "; ".join(
        f"{value['text'][:160].rstrip('.')}" for value in values
    )
    description = (
        "The analysed documents state more than one submission deadline "
        f"({len(seen)} distinct dates). Bidders cannot rely on a single date until the buyer "
        "confirms which one governs."
    )
    score = 68
    return {
        "ruleKey": "conflicting_deadlines",
        "category": "documentation",
        "title": "Conflicting submission deadlines",
        "description": description,
        "severity": severity_for(score),
        "riskScore": score,
        "whyItMatters": (
            "Submitting after the governing deadline makes a bid late and therefore non-responsive, "
            "while preparing for the earliest date costs time and money."
        ),
        "impact": "Risk of a late or prematurely prepared bid, and of pricing against the wrong schedule.",
        "mitigation": (
            "Send a written clarification request asking the buyer to confirm the governing deadline "
            "and record the answer with the bid file."
        ),
        "sourceText": readable,
        "sourceDocumentId": values[0]["documentId"],
        "sourceDocumentName": values[0]["documentName"],
        "sourcePage": values[0]["page"],
        "sourceChunkId": values[0]["chunkId"],
        "sectionTitle": values[0]["sectionTitle"],
        "confidence": 0.9,
        "reviewStatus": "pending",
        "aiReasoning": (
            "Cross-document date comparison found distinct submission deadlines: "
            + ", ".join(labels)
            + "."
        )[:1200],
        "evidence": values,
        "dedupeKey": "conflicting_deadlines:" + fingerprint("|".join(labels)),
        "source": "rules",
    }


def detect_short_submission_window(
    context: dict[str, Any],
    chunks: list[dict[str, Any]],
    page_index: PageIndex,
) -> dict[str, Any] | None:
    """Adds a timeline finding when the tender window itself is short."""
    window = context.get("submissionWindowDays")
    if not isinstance(window, (int, float)) or window < 0 or window > 21:
        return None

    evidence = None
    for chunk in chunks:
        document_id = str(chunk.get("documentId") or "")
        fallback_page = int(chunk.get("pageStart") or 1)
        for sentence in split_sentences(chunk.get("text") or ""):
            if _DEADLINE_HINT.search(sentence):
                page = page_index.page_for(document_id, sentence, fallback_page)
                evidence = _evidence(
                    chunk, sentence, page, chunk.get("documentName") or "Document"
                )
                break
        if evidence:
            break

    if not evidence:
        return None

    score = 64 if window <= 7 else 58 if window <= 14 else 50
    days_label = f"{int(window)} day(s)" if window else "the same day"
    return {
        "ruleKey": "short_submission_window",
        "category": "timeline",
        "title": "Short submission window",
        "description": (
            f"The tender record allows {days_label} between creation and the submission deadline, "
            "which is short for the documentation and guarantees required."
        ),
        "severity": severity_for(score),
        "riskScore": score,
        "whyItMatters": (
            "A compressed bid period increases the risk of missing mandatory documents, guarantees "
            "or pricing reviews."
        ),
        "impact": "Higher chance of a non-compliant bid.",
        "mitigation": (
            "Start the guarantee and reference-letter requests immediately and ask the buyer in writing "
            "for an extension."
        ),
        "sourceText": evidence["text"],
        "sourceDocumentId": evidence["documentId"],
        "sourceDocumentName": evidence["documentName"],
        "sourcePage": evidence["page"],
        "sourceChunkId": evidence["chunkId"],
        "sectionTitle": evidence["sectionTitle"],
        "confidence": 0.85,
        "reviewStatus": "pending",
        "aiReasoning": (
            f"Submission deadline minus tender creation date = {window} day(s). "
            "This is below the configured 21-day threshold."
        ),
        "evidence": [evidence],
        "dedupeKey": "short_submission_window:" + fingerprint(str(context.get("submissionDeadline"))),
        "source": "rules",
    }


def detect_missing_information(
    corpus_text: str, *, has_pages: bool
) -> list[dict[str, Any]]:
    """Topics with no textual trace anywhere in the analysed documents."""
    haystack = normalise(corpus_text)
    if not haystack:
        return []

    missing: list[dict[str, Any]] = []
    for key, topic in MISSING_INFORMATION_TOPICS.items():
        keywords = tuple(str(word).lower() for word in topic["keywords"])
        if any(keyword in haystack for keyword in keywords):
            continue
        missing.append(
            {
                "key": key,
                "category": topic["category"],
                "title": topic["title"],
                "description": (
                    "No clause covering this topic was found in the analysed document text "
                    f"({len(haystack):,} characters)."
                    if has_pages
                    else "No clause covering this topic was found in the retrieved passages."
                ),
                "suggestion": topic["suggestion"],
                "severity": "needs_review",
                "confidence": 0.8 if has_pages else 0.55,
            }
        )
    return missing
