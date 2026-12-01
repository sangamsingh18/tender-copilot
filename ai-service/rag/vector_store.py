"""ChromaDB persistence layer.

Only this module talks to Chroma; the Node API is the only caller and the
React client never sees a Chroma collection, path or id. Every record carries
its owner, tender, document, page and section metadata so retrieval can be
filtered and citations can be built without a second lookup.
"""
from __future__ import annotations

import os
import threading
from typing import Any, Iterable

from app import config

_WRITE_LOCK = threading.Lock()


class VectorStoreError(RuntimeError):
    """Raised when the vector database cannot be opened or queried."""


class ChromaVectorStore:
    def __init__(self, persist_dir: str | None = None, collection_name: str | None = None) -> None:
        self.persist_dir = persist_dir or config.CHROMA_PERSIST_DIR
        self.collection_name = collection_name or config.CHROMA_COLLECTION
        self._client = None
        self._collection = None

    # -- lifecycle ----------------------------------------------------------
    @property
    def collection(self):
        if self._collection is None:
            try:
                import chromadb
                from chromadb.config import Settings

                os.makedirs(self.persist_dir, exist_ok=True)
                self._client = chromadb.PersistentClient(
                    path=self.persist_dir,
                    settings=Settings(anonymized_telemetry=False, allow_reset=False),
                )
                self._collection = self._client.get_or_create_collection(
                    name=self.collection_name,
                    metadata={"hnsw:space": "cosine"},
                    embedding_function=None,
                )
            except Exception as exc:  # noqa: BLE001
                raise VectorStoreError(f"ChromaDB could not be opened: {exc}") from exc
        return self._collection

    def healthy(self) -> dict[str, Any]:
        try:
            count = self.collection.count()
            return {
                "available": True,
                "collection": self.collection_name,
                "persistDir": self.persist_dir,
                "chunks": count,
            }
        except Exception as exc:  # noqa: BLE001
            return {
                "available": False,
                "collection": self.collection_name,
                "persistDir": self.persist_dir,
                "chunks": 0,
                "error": str(exc)[:300],
            }

    # -- writes -------------------------------------------------------------
    def upsert(
        self,
        ids: list[str],
        embeddings: list[list[float]],
        documents: list[str],
        metadatas: list[dict[str, Any]],
    ) -> int:
        if not ids:
            return 0
        with _WRITE_LOCK:
            self.collection.upsert(
                ids=ids,
                embeddings=embeddings,
                documents=documents,
                metadatas=[_clean_metadata(meta) for meta in metadatas],
            )
        return len(ids)

    def delete_ids(self, ids: Iterable[str]) -> int:
        items = [item for item in ids if item]
        if not items:
            return 0
        with _WRITE_LOCK:
            for start in range(0, len(items), 500):
                self.collection.delete(ids=items[start : start + 500])
        return len(items)

    def delete_document(self, document_id: str) -> int:
        return self._delete_where({"documentId": str(document_id)})

    def delete_tender(self, tender_id: str) -> int:
        return self._delete_where({"tenderId": str(tender_id)})

    def _delete_where(self, where: dict[str, Any]) -> int:
        existing = self.get_where(where, include_documents=False)
        ids = [item["id"] for item in existing]
        return self.delete_ids(ids)

    # -- reads --------------------------------------------------------------
    def get_where(self, where: dict[str, Any], include_documents: bool = True) -> list[dict[str, Any]]:
        include = ["metadatas"]
        if include_documents:
            include.append("documents")
        result = self.collection.get(where=where or None, include=include)
        ids = result.get("ids") or []
        documents = result.get("documents") or [None] * len(ids)
        metadatas = result.get("metadatas") or [{}] * len(ids)
        return [
            {"id": ids[index], "text": documents[index] or "", "metadata": metadatas[index] or {}}
            for index in range(len(ids))
        ]

    def document_chunks(self, document_id: str) -> list[dict[str, Any]]:
        return self.get_where({"documentId": str(document_id)})

    def query(
        self,
        embedding: list[float],
        top_k: int,
        where: dict[str, Any] | None = None,
    ) -> list[dict[str, Any]]:
        if not embedding:
            return []
        result = self.collection.query(
            query_embeddings=[embedding],
            n_results=max(1, top_k),
            where=where or None,
            include=["documents", "metadatas", "distances"],
        )
        ids = (result.get("ids") or [[]])[0]
        documents = (result.get("documents") or [[]])[0]
        metadatas = (result.get("metadatas") or [[]])[0]
        distances = (result.get("distances") or [[]])[0]
        rows = []
        for index, item_id in enumerate(ids):
            distance = float(distances[index]) if index < len(distances) else 1.0
            similarity = max(0.0, min(1.0, 1.0 - distance))
            rows.append(
                {
                    "id": item_id,
                    "text": documents[index] if index < len(documents) else "",
                    "metadata": metadatas[index] if index < len(metadatas) else {},
                    "distance": distance,
                    "similarity": similarity,
                }
            )
        return rows

    def count(self, where: dict[str, Any] | None = None) -> int:
        if where:
            return len(self.get_where(where, include_documents=False))
        return self.collection.count()


def _clean_metadata(metadata: dict[str, Any]) -> dict[str, Any]:
    cleaned: dict[str, Any] = {}
    for key, value in metadata.items():
        if value is None:
            continue
        if isinstance(value, bool):
            cleaned[key] = value
        elif isinstance(value, (int, float)):
            cleaned[key] = value
        elif isinstance(value, str):
            cleaned[key] = value[:4000]
        else:
            cleaned[key] = str(value)[:4000]
    return cleaned


_STORE: ChromaVectorStore | None = None


def get_vector_store() -> ChromaVectorStore:
    global _STORE
    if _STORE is None:
        _STORE = ChromaVectorStore()
    return _STORE


def reset_vector_store() -> None:
    global _STORE
    _STORE = None
