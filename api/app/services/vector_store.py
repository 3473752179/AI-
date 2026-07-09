from __future__ import annotations

from typing import Iterable

import chromadb
from langchain_text_splitters import RecursiveCharacterTextSplitter
from sentence_transformers import SentenceTransformer

from api.app.config import CHROMA_DIR


EMBED_MODEL = SentenceTransformer("sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2")
CHROMA_CLIENT = chromadb.PersistentClient(path=str(CHROMA_DIR))
COLLECTION = CHROMA_CLIENT.get_or_create_collection(name="ai_learning_assistant")
TEXT_SPLITTER = RecursiveCharacterTextSplitter(chunk_size=500, chunk_overlap=80)


def _normalize_text(value: object) -> str:
    text = str(value or "")
    text = text.replace("\x00", " ")
    return " ".join(text.split()).strip()


def sanitize_chunks(chunks: Iterable[object]) -> list[str]:
    normalized = [_normalize_text(chunk) for chunk in chunks]
    return [chunk for chunk in normalized if chunk]


def embed_texts(texts: list[str]) -> list[list[float]]:
    safe_texts = sanitize_chunks(texts)
    if not safe_texts:
        return []
    try:
        vectors = EMBED_MODEL.encode(safe_texts, normalize_embeddings=True)
        return [vector.tolist() for vector in vectors]
    except Exception as error:
        embedding_size = EMBED_MODEL.get_sentence_embedding_dimension()
        recovered_vectors: list[list[float]] = []
        for index, text in enumerate(safe_texts):
            try:
                vector = EMBED_MODEL.encode(text, normalize_embeddings=True)
                recovered_vectors.append(vector.tolist())
            except Exception as item_error:
                recovered_vectors.append([0.0] * embedding_size)
        return recovered_vectors


def upsert_document(document_id: str, title: str, text: str) -> int:
    normalized_text = _normalize_text(text)
    chunks = sanitize_chunks(TEXT_SPLITTER.split_text(normalized_text))
    if not chunks:
        return 0
    ids = [f"{document_id}-{index}" for index, _ in enumerate(chunks)]
    vectors = embed_texts(chunks)
    if len(vectors) != len(chunks):
        raise ValueError("文档向量化失败，分块数量与向量数量不一致")
    COLLECTION.upsert(
        ids=ids,
        documents=chunks,
        embeddings=vectors,
        metadatas=[{"document_id": document_id, "title": title}] * len(chunks),
    )
    return len(chunks)


def delete_document(document_id: str) -> None:
    result = COLLECTION.get(where={"document_id": document_id})
    ids = result.get("ids", [])
    if ids:
        COLLECTION.delete(ids=ids)


def query_knowledge(query: str, limit: int = 4) -> list[dict[str, object]]:
    query_vector = embed_texts([query])[0]
    result = COLLECTION.query(query_embeddings=[query_vector], n_results=limit)
    documents = result.get("documents", [[]])[0]
    metadatas = result.get("metadatas", [[]])[0]
    return [
        {"content": content, "metadata": metadata}
        for content, metadata in zip(documents, metadatas)
    ]
