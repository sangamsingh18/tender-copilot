"""LLM answer generation: Groq primary, OpenAI alternative, extractive fallback.

Every provider receives the same grounded prompt and must return citations that
are validated against the retrieved sources. When no API key is configured the
service answers extractively from the retrieved passages instead of failing, and
labels the answer so the UI never presents it as a model-generated answer.
"""
from __future__ import annotations

import json
import re
import time
from dataclasses import dataclass, field
from typing import Any

from app import config

from .prompt import STREAM_SYSTEM_PROMPT, SYSTEM_PROMPT, build_human_message

_CITATION_MARKER = re.compile(r"\[S(\d+)\]")
_JSON_BLOCK = re.compile(r"\{.*\}", re.S)
_SENTENCE_SPLIT = re.compile(r"(?<=[.!?])\s+(?=[A-Z0-9(])")

INSUFFICIENT_ANSWER = (
    "The tender documents provided do not contain enough information to answer this question."
)
FALLBACK_NOTICE = (
    "No LLM API key is configured, so this answer was assembled directly from the retrieved "
    "passages (extractive mode). Configure GROQ_API_KEY or OPENAI_API_KEY for generated answers."
)


class LlmError(RuntimeError):
    """Raised when the configured chat provider fails."""


@dataclass
class LlmResult:
    answer: str
    citation_indexes: list[int]
    confidence: str
    insufficient: bool
    provider: str
    model: str
    fallback: bool
    latency_ms: int
    usage: dict[str, Any] = field(default_factory=dict)
    notice: str = ""

    def describe(self) -> dict[str, Any]:
        return {
            "provider": self.provider,
            "model": self.model,
            "fallback": self.fallback,
            "latencyMs": self.latency_ms,
            "usage": self.usage,
            "notice": self.notice,
        }


def _extract_json(text: str) -> dict[str, Any] | None:
    candidate = (text or "").strip()
    if candidate.startswith("```"):
        candidate = re.sub(r"^```[a-zA-Z]*\s*", "", candidate)
        candidate = re.sub(r"\s*```$", "", candidate)
    match = _JSON_BLOCK.search(candidate)
    if not match:
        return None
    try:
        parsed = json.loads(match.group(0))
    except json.JSONDecodeError:
        return None
    return parsed if isinstance(parsed, dict) else None


def _markers_in(text: str) -> list[int]:
    seen: list[int] = []
    for match in _CITATION_MARKER.finditer(text or ""):
        index = int(match.group(1))
        if index not in seen:
            seen.append(index)
    return seen


class LlmService:
    def __init__(self, provider: str | None = None) -> None:
        self.requested_provider = (provider or config.LLM_PROVIDER or "groq").lower()

    # -- configuration ------------------------------------------------------
    def _resolve(self) -> tuple[str, str, str]:
        """Returns (effective provider, model, api key)."""
        provider = self.requested_provider
        if provider == "openai":
            return "openai", config.OPENAI_MODEL, config.OPENAI_API_KEY
        if provider in {"groq", "default"}:
            if config.GROQ_API_KEY:
                return "groq", config.GROQ_MODEL, config.GROQ_API_KEY
            if config.OPENAI_API_KEY:
                return "openai", config.OPENAI_MODEL, config.OPENAI_API_KEY
            return "extractive", "extractive-retrieval", ""
        return "extractive", "extractive-retrieval", ""

    def describe(self) -> dict[str, Any]:
        provider, model, key = self._resolve()
        return {
            "provider": provider,
            "model": model,
            "fallback": provider == "extractive",
            "configured": bool(key),
            "requestedProvider": self.requested_provider,
            "groqConfigured": bool(config.GROQ_API_KEY),
            "openaiConfigured": bool(config.OPENAI_API_KEY),
            "temperature": config.LLM_TEMPERATURE,
            "maxTokens": config.LLM_MAX_TOKENS,
        }

    # -- generation ---------------------------------------------------------
    def _chat_model(self, provider: str, model: str, api_key: str):
        if provider == "groq":
            try:
                from langchain_groq import ChatGroq
            except ImportError as exc:  # pragma: no cover
                raise LlmError(f"langchain-groq is not installed: {exc}") from exc
            return ChatGroq(
                model=model,
                api_key=api_key,
                temperature=config.LLM_TEMPERATURE,
                max_tokens=config.LLM_MAX_TOKENS,
                timeout=config.LLM_TIMEOUT_SECONDS,
                max_retries=config.LLM_RETRIES,
            )
        try:
            from langchain_openai import ChatOpenAI
        except ImportError as exc:  # pragma: no cover
            raise LlmError(f"langchain-openai is not installed: {exc}") from exc
        return ChatOpenAI(
            model=model,
            api_key=api_key,
            temperature=config.LLM_TEMPERATURE,
            max_tokens=config.LLM_MAX_TOKENS,
            timeout=config.LLM_TIMEOUT_SECONDS,
            max_retries=config.LLM_RETRIES,
        )

    def generate(
        self,
        question: str,
        context: str,
        history: list[dict] | None = None,
        sources: list[dict] | None = None,
    ) -> LlmResult:
        provider, model, api_key = self._resolve()
        started = time.time()

        if provider == "extractive":
            result = self._extractive(question, sources or [])
            result.latency_ms = int((time.time() - started) * 1000)
            return result

        try:
            from langchain_core.messages import HumanMessage, SystemMessage

            chat = self._chat_model(provider, model, api_key)
            response = chat.invoke(
                [
                    SystemMessage(content=SYSTEM_PROMPT),
                    HumanMessage(
                        content=build_human_message(question, context, history or [])
                    ),
                ]
            )
            raw = response.content
            if isinstance(raw, list):  # some providers return content blocks
                raw = "".join(
                    block.get("text", "") if isinstance(block, dict) else str(block)
                    for block in raw
                )
            usage = getattr(response, "usage_metadata", None) or {}
        except Exception as exc:  # noqa: BLE001
            raise LlmError(f"{provider} request failed: {exc}") from exc

        parsed = _extract_json(raw)
        if parsed is None:
            answer = str(raw or "").strip()
            citations = _markers_in(answer)
            return LlmResult(
                answer=answer or INSUFFICIENT_ANSWER,
                citation_indexes=citations,
                confidence="low",
                insufficient=not citations,
                provider=provider,
                model=model,
                fallback=False,
                latency_ms=int((time.time() - started) * 1000),
                usage=dict(usage),
                notice="The model reply was not valid JSON; text and inline citations were used.",
            )

        answer = str(parsed.get("answer") or "").strip() or INSUFFICIENT_ANSWER
        raw_citations = parsed.get("citations") or []
        citations: list[int] = []
        if isinstance(raw_citations, list):
            for item in raw_citations:
                try:
                    index = int(item)
                except (TypeError, ValueError):
                    continue
                if index > 0 and index not in citations:
                    citations.append(index)
        for index in _markers_in(answer):
            if index not in citations:
                citations.append(index)
        confidence = str(parsed.get("confidence") or "medium").lower()
        if confidence not in {"high", "medium", "low"}:
            confidence = "medium"
        insufficient = bool(parsed.get("insufficient")) or not citations
        return LlmResult(
            answer=answer,
            citation_indexes=citations,
            confidence=confidence,
            insufficient=insufficient,
            provider=provider,
            model=model,
            fallback=False,
            latency_ms=int((time.time() - started) * 1000),
            usage=dict(usage),
        )

    def complete_json(self, system_prompt: str, human_prompt: str) -> dict[str, Any] | None:
        """Runs one structured completion and returns the JSON object, if any.

        Used by the risk engine for optional enrichment. Returns None in
        extractive mode so callers can fall back to deterministic logic.
        """
        provider, model, api_key = self._resolve()
        if provider == "extractive":
            return None
        try:
            from langchain_core.messages import HumanMessage, SystemMessage

            chat = self._chat_model(provider, model, api_key)
            response = chat.invoke(
                [SystemMessage(content=system_prompt), HumanMessage(content=human_prompt)]
            )
            raw = response.content
            if isinstance(raw, list):
                raw = "".join(
                    block.get("text", "") if isinstance(block, dict) else str(block)
                    for block in raw
                )
            return _extract_json(str(raw or ""))
        except Exception as exc:  # noqa: BLE001
            raise LlmError(f"{provider} structured request failed: {exc}") from exc

    def citations_from_text(self, text: str) -> list[int]:
        """Returns the [S#] markers present in a generated answer."""
        return _markers_in(text)

    def stream(
        self,
        question: str,
        context: str,
        history: list[dict] | None = None,
        sources: list[dict] | None = None,
    ):
        """Yields answer deltas. Real token streaming with a provider, otherwise
        the extractive answer is emitted in slices so the UI behaves the same."""
        provider, model, api_key = self._resolve()
        if provider == "extractive":
            text = self._extractive(question, sources or []).answer
            step = 80
            for start in range(0, len(text), step):
                yield text[start : start + step]
            return

        try:
            from langchain_core.messages import HumanMessage, SystemMessage

            chat = self._chat_model(provider, model, api_key)
            messages = [
                SystemMessage(content=STREAM_SYSTEM_PROMPT),
                HumanMessage(content=build_human_message(question, context, history or [])),
            ]
            for chunk in chat.stream(messages):
                content = chunk.content
                if isinstance(content, list):
                    content = "".join(
                        block.get("text", "") if isinstance(block, dict) else str(block)
                        for block in content
                    )
                if content:
                    yield str(content)
        except Exception as exc:  # noqa: BLE001
            raise LlmError(f"{provider} streaming request failed: {exc}") from exc

    # -- extractive fallback ------------------------------------------------
    def _extractive(self, question: str, sources: list[dict]) -> LlmResult:
        from .retrieval import tokenize_query

        query_terms = set(tokenize_query(question))
        scored: list[tuple[float, str, int]] = []
        for index, source in enumerate(sources, start=1):
            text = str(source.get("text") or "")
            for sentence in _SENTENCE_SPLIT.split(text):
                clean = sentence.strip()
                if len(clean) < 40:
                    continue
                terms = set(tokenize_query(clean))
                if not terms:
                    continue
                matched = len(query_terms & terms)
                overlap = matched / max(1, len(query_terms))
                # Require substantial query coverage, not a single shared word.
                # "warranty period for the lunar rover" must not be answered with
                # a generic warranty clause that never mentions a lunar rover,
                # while a two-word query only needs one of its terms.
                required = 2 if len(query_terms) >= 3 else 1
                if overlap < 0.34 or matched < required:
                    continue
                scored.append((overlap, clean[:600], index))

        scored.sort(key=lambda item: (-item[0], item[2], len(item[1])))
        picked: list[tuple[float, str, int]] = []
        seen_text: set[str] = set()
        for item in scored:
            key = item[1][:120].lower()
            if key in seen_text:
                continue
            seen_text.add(key)
            picked.append(item)
            if len(picked) >= 4:
                break

        if not picked:
            return LlmResult(
                answer=INSUFFICIENT_ANSWER,
                citation_indexes=[],
                confidence="low",
                insufficient=True,
                provider="extractive",
                model="extractive-retrieval",
                fallback=True,
                latency_ms=0,
                notice=FALLBACK_NOTICE,
            )

        best = picked[0][0]
        confidence = "high" if best >= 0.6 else "medium" if best >= 0.3 else "low"
        lines = ["Based on the retrieved tender passages:", ""]
        for _, sentence, index in picked:
            lines.append(f"- {sentence} [S{index}]")
        lines.append("")
        lines.append(
            "Interpretation: the passages above are quoted from the uploaded documents; "
            "no value outside them has been inferred."
        )
        return LlmResult(
            answer="\n".join(lines),
            citation_indexes=sorted({index for _, _, index in picked}),
            confidence=confidence,
            insufficient=False,
            provider="extractive",
            model="extractive-retrieval",
            fallback=True,
            latency_ms=0,
            notice=FALLBACK_NOTICE,
        )


_SERVICE: LlmService | None = None


def get_llm_service() -> LlmService:
    global _SERVICE
    if _SERVICE is None:
        _SERVICE = LlmService()
    return _SERVICE


def reset_llm_service() -> None:
    global _SERVICE
    _SERVICE = None
