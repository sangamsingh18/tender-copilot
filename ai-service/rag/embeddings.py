"""Embedding generation with a configurable, embedding-capable provider.

Groq is a chat-completion provider and does not expose an embeddings endpoint,
so the chat model is never used here. Supported providers:

* ``local``  - Chroma's bundled all-MiniLM-L6-v2 ONNX model (no API key, CPU).
* ``openai`` - any OpenAI-compatible embeddings API (`text-embedding-3-small`).
* ``hash``   - deterministic hashed bag-of-words vector. Lexical, not neural;
  it exists so the pipeline is testable and usable without downloads/keys and
  is always labelled as such in responses.
"""
from __future__ import annotations

import hashlib
import math
import re
import time
from typing import Any, Iterable

from app import config

_TOKEN = re.compile(r"[a-z0-9][a-z0-9'\-]+")
_STOPWORDS = {
    "the", "and", "for", "with", "that", "this", "from", "shall", "must", "will", "are",
    "was", "were", "has", "have", "been", "any", "all", "its", "not", "但", "of", "to",
    "in", "on", "by", "as", "at", "or", "be", "is", "it", "a", "an", "we", "you",
}


class EmbeddingError(RuntimeError):
    """Raised when an embedding provider cannot produce vectors."""


def tokenize(text: str) -> list[str]:
    tokens = [token.strip("-'") for token in _TOKEN.findall((text or "").lower())]
    return [token for token in tokens if len(token) > 1 and token not in _STOPWORDS]


def _normalise(vector: list[float]) -> list[float]:
    norm = math.sqrt(sum(value * value for value in vector)) or 1.0
    return [value / norm for value in vector]


class HashEmbeddingFunction:
    """Deterministic lexical embedding: hashed unigrams + bigrams, L2-normalised."""

    provider = "hash"
    model = "hashed-token-v1"

    def __init__(self, dimensions: int = 384) -> None:
        self.dimensions = max(64, int(dimensions))

    def name(self) -> str:
        return f"{self.provider}:{self.model}:{self.dimensions}"

    def _embed_one(self, text: str) -> list[float]:
        vector = [0.0] * self.dimensions
        tokens = tokenize(text)
        weighted: list[tuple[str, float]] = [(token, 1.0) for token in tokens]
        weighted += [(f"{tokens[i]} {tokens[i + 1]}", 0.5) for i in range(len(tokens) - 1)]
        for token, weight in weighted:
            digest = hashlib.blake2b(token.encode("utf-8"), digest_size=8).digest()
            bucket = int.from_bytes(digest[:4], "big") % self.dimensions
            sign = 1.0 if digest[4] & 1 else -1.0
            vector[bucket] += sign * weight
        return _normalise(vector)

    def __call__(self, input: Iterable[str]) -> list[list[float]]:  # noqa: A002 - chroma interface
        return [self._embed_one(text) for text in input]


class LocalMiniLmEmbeddingFunction:
    """Chroma's ONNX all-MiniLM-L6-v2 model wrapped with explicit metadata."""

    provider = "local"
    model = "all-MiniLM-L6-v2"
    dimensions = 384

    def __init__(self) -> None:
        self._function = None

    def _load(self):
        if self._function is None:
            try:
                from chromadb.utils.embedding_functions import DefaultEmbeddingFunction

                self._function = DefaultEmbeddingFunction()
            except Exception as exc:  # noqa: BLE001 - surfaced as EmbeddingError
                raise EmbeddingError(f"Local embedding model unavailable: {exc}") from exc
        return self._function

    def name(self) -> str:
        return f"{self.provider}:{self.model}:{self.dimensions}"

    def __call__(self, input: Iterable[str]) -> list[list[float]]:  # noqa: A002
        return [list(map(float, vector)) for vector in self._load()(list(input))]


class EmbeddingService:
    """Batches, retries and labels embeddings for one configured model."""

    def __init__(
        self,
        provider: str | None = None,
        model: str | None = None,
        *,
        batch_size: int | None = None,
        allow_fallback: bool | None = None,
    ) -> None:
        self.requested_provider = (provider or config.EMBEDDING_PROVIDER or "local").lower()
        self.requested_model = (model or config.EMBEDDING_MODEL or "").strip()
        self.batch_size = max(1, batch_size or config.EMBEDDING_BATCH_SIZE)
        self.allow_fallback = (
            config.EMBEDDING_ALLOW_FALLBACK if allow_fallback is None else bool(allow_fallback)
        )
        self._function: Any = None
        self._client: Any = None
        self.fallback_used = False
        self.last_error = ""

    # -- provider selection -------------------------------------------------
    def _build(self):
        provider = self.requested_provider
        if provider in {"local", "onnx", "minilm", "default"}:
            return LocalMiniLmEmbeddingFunction()
        if provider in {"hash", "hashed", "deterministic"}:
            return HashEmbeddingFunction(config.EMBEDDING_DIMENSIONS)
        if provider in {"openai", "azure-openai"}:
            return self  # OpenAI is called directly in `_embed_remote`
        raise EmbeddingError(f"Unsupported EMBEDDING_PROVIDER: {provider}")

    @property
    def provider(self) -> str:
        if self.fallback_used:
            return "hash"
        return self.requested_provider

    @property
    def model(self) -> str:
        if self.fallback_used:
            return HashEmbeddingFunction.model
        if self.requested_provider in {"local", "onnx", "minilm", "default"}:
            return LocalMiniLmEmbeddingFunction.model
        if self.requested_provider in {"hash", "hashed", "deterministic"}:
            return HashEmbeddingFunction.model
        return self.requested_model or "text-embedding-3-small"

    @property
    def version(self) -> str:
        return f"{self.provider}:{self.model}"

    @property
    def dimensions(self) -> int:
        if self.provider == "hash":
            return config.EMBEDDING_DIMENSIONS
        if self.provider == "local":
            return LocalMiniLmEmbeddingFunction.dimensions
        return 0

    def describe(self) -> dict[str, Any]:
        return {
            "provider": self.provider,
            "model": self.model,
            "version": self.version,
            "dimensions": self.dimensions,
            "batchSize": self.batch_size,
            "fallback": self.fallback_used,
            "requestedProvider": self.requested_provider,
            "lastError": self.last_error,
            "configured": self.is_configured(),
        }

    def is_configured(self) -> bool:
        if self.requested_provider in {"openai", "azure-openai"}:
            return bool(config.OPENAI_API_KEY)
        return True

    # -- embedding ----------------------------------------------------------
    def _ensure_function(self):
        if self._function is not None:
            return self._function
        try:
            self._function = self._build()
        except EmbeddingError:
            if not self.allow_fallback:
                raise
            self.fallback_used = True
            self._function = HashEmbeddingFunction(config.EMBEDDING_DIMENSIONS)
        return self._function

    def _openai_client(self):
        if self._client is None:
            if not config.OPENAI_API_KEY:
                raise EmbeddingError(
                    "OPENAI_API_KEY is not configured; EMBEDDING_PROVIDER=openai cannot run"
                )
            try:
                from openai import OpenAI
            except ImportError as exc:  # pragma: no cover - dependency is pinned
                raise EmbeddingError(f"openai package is not installed: {exc}") from exc
            self._client = OpenAI(
                api_key=config.OPENAI_API_KEY,
                timeout=config.EMBEDDING_TIMEOUT_SECONDS,
                max_retries=0,
            )
        return self._client

    def _embed_remote(self, texts: list[str]) -> list[list[float]]:
        client = self._openai_client()
        model = self.requested_model or "text-embedding-3-small"
        attempts = config.EMBEDDING_RETRIES + 1
        last: Exception | None = None
        for attempt in range(1, attempts + 1):
            try:
                response = client.embeddings.create(model=model, input=texts)
                ordered = sorted(response.data, key=lambda item: item.index)
                return [list(map(float, item.embedding)) for item in ordered]
            except Exception as exc:  # noqa: BLE001 - classified below
                last = exc
                status = getattr(exc, "status_code", None)
                retryable = status in {408, 409, 429} or (status or 0) >= 500 or status is None
                if not retryable or attempt == attempts:
                    break
                time.sleep(min(8.0, 0.75 * (2 ** (attempt - 1))))
        raise EmbeddingError(f"Embedding provider failed: {last}") from last

    def embed_texts(self, texts: Iterable[str]) -> list[list[float]]:
        items = [str(text or "") for text in texts]
        if not items:
            return []
        function = self._ensure_function()
        vectors: list[list[float]] = []
        for start in range(0, len(items), self.batch_size):
            batch = [item if item.strip() else " " for item in items[start : start + self.batch_size]]
            try:
                if function is self:
                    vectors.extend(self._embed_remote(batch))
                else:
                    vectors.extend(
                        [list(map(float, vector)) for vector in function(batch)]
                    )
            except EmbeddingError:
                raise
            except Exception as exc:  # noqa: BLE001
                if self.requested_provider in {"local", "onnx", "minilm", "default"} and self.allow_fallback:
                    self.fallback_used = True
                    self.last_error = str(exc)[:300]
                    self._function = HashEmbeddingFunction(config.EMBEDDING_DIMENSIONS)
                    vectors.extend(self._function(batch))
                else:
                    raise EmbeddingError(f"Embedding generation failed: {exc}") from exc
        return vectors

    def embed_query(self, text: str) -> list[float]:
        vectors = self.embed_texts([text])
        return vectors[0] if vectors else []


_SERVICE: EmbeddingService | None = None


def get_embedding_service() -> EmbeddingService:
    global _SERVICE
    if _SERVICE is None:
        _SERVICE = EmbeddingService()
    return _SERVICE


def reset_embedding_service() -> None:
    """Test hook: drops the cached provider so env changes are picked up."""
    global _SERVICE
    _SERVICE = None
