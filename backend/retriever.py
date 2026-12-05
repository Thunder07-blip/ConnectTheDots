"""Retriever: filter by concept first, then rank by similarity (orchestration.md section 9).

The corpus is the curated notes in knowledge.py plus one chunk per graph definition, so every concept has
at least one dated, sourced chunk. Ranking is TF-IDF cosine (standard library only, deterministic). Swapping
in Gemini embeddings + pgvector later only replaces `_score`; the chunk contract stays the same.
"""
from __future__ import annotations

import math
import re
from collections import Counter
from dataclasses import dataclass, field
from typing import Any, Dict, Iterable, List, Optional, Tuple

from .knowledge import NOTES

_WORD = re.compile(r"[a-z0-9]+")
_STOP = set("the a an of and to in is it by for on from that with as are be this its or at which into each one can "
            "so than then them they their what when where how why who does do not no but if we you your".split())


def _tokens(text: str) -> List[str]:
    return [w for w in _WORD.findall(text.lower()) if w not in _STOP and len(w) > 1]


@dataclass
class Chunk:
    id: str
    concept_id: str
    kind: str
    text: str
    source: str
    date: str
    status: str = "established"
    lines: Optional[List[str]] = None
    code: Optional[str] = None
    vec: Dict[str, float] = field(default_factory=dict, repr=False)

    def public(self) -> Dict[str, Any]:
        d = {"id": self.id, "concept_id": self.concept_id, "kind": self.kind, "text": self.text,
             "source": self.source, "date": self.date, "status": self.status}
        if self.lines:
            d["lines"] = self.lines
        if self.code:
            d["code"] = self.code
        return d


class Retriever:
    def __init__(self, engine, notes: Iterable[Dict[str, Any]] = NOTES):
        self.engine = engine
        self.chunks: List[Chunk] = []
        for cid in engine.topological_order():
            n = engine.node(cid)
            self.chunks.append(Chunk(f"def:{cid}", cid, "definition", n.definition,
                                     "ConnectTheDots concept graph v1.1", "2025"))
        for i, note in enumerate(notes):
            if note["concept"] not in engine:
                continue  # never let the corpus introduce concepts the graph does not know
            src, date = note["source"]
            self.chunks.append(Chunk(f"note:{i}", note["concept"], note["kind"], note["text"], src, date,
                                     note.get("status", "established"), note.get("lines"), note.get("code")))
        df: Counter = Counter()
        docs = []
        for c in self.chunks:
            name = engine.node(c.concept_id).name
            toks = _tokens(f"{name} {c.text} {' '.join(c.lines or [])}")
            docs.append(Counter(toks))
            df.update(set(toks))
        n = len(self.chunks)
        self.idf = {w: math.log((n + 1) / (d + 1)) + 1 for w, d in df.items()}
        for c, tf in zip(self.chunks, docs):
            c.vec = self._vec(tf)
        self.by_concept: Dict[str, List[Chunk]] = {}
        for c in self.chunks:
            self.by_concept.setdefault(c.concept_id, []).append(c)

    def _vec(self, tf: Counter) -> Dict[str, float]:
        v = {w: (1 + math.log(k)) * self.idf.get(w, 1.0) for w, k in tf.items()}
        norm = math.sqrt(sum(x * x for x in v.values())) or 1.0
        return {w: x / norm for w, x in v.items()}

    @staticmethod
    def _score(a: Dict[str, float], b: Dict[str, float]) -> float:
        if len(a) > len(b):
            a, b = b, a
        return sum(x * b.get(w, 0.0) for w, x in a.items())

    def for_concept(self, concept_id: str, query: str = "", k: int = 6,
                    related: Iterable[str] = ()) -> List[Chunk]:
        """Chunks for one concept (plus optional related concepts), ranked by the query if given."""
        pool = list(self.by_concept.get(concept_id, []))
        for r in related:
            pool += [c for c in self.by_concept.get(r, []) if c.kind != "definition"]
        if not query:
            order = {"definition": 0, "intuition": 1, "mechanism": 2, "math": 3, "code": 4, "pitfall": 5}
            pool.sort(key=lambda c: (c.concept_id != concept_id, order.get(c.kind, 9)))
            return pool[:k]
        q = self._vec(Counter(_tokens(query)))
        scored = sorted(pool, key=lambda c: (-(self._score(q, c.vec) + (0.15 if c.concept_id == concept_id else 0)), c.id))
        return scored[:k]

    def search(self, query: str, k: int = 5) -> List[Tuple[Chunk, float]]:
        q = self._vec(Counter(_tokens(query)))
        scored = [(c, self._score(q, c.vec)) for c in self.chunks]
        scored.sort(key=lambda x: -x[1])
        return [(c, round(s, 4)) for c, s in scored[:k] if s > 0]
