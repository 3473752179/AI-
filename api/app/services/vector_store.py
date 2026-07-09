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


def embed_texts(texts: list[str]) -> list[list[float]]:
    vectors = EMBED_MODEL.encode(texts, normalize_embeddings=True)
    return [vector.tolist() for vector in vectors]


def upsert_document(document_id: str, title: str, text: str) -> int:
    chunks = TEXT_SPLITTER.split_text(text)
    if not chunks:
        return 0
    ids = [f"{document_id}-{index}" for index, _ in enumerate(chunks)]
    vectors = embed_texts(chunks)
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
