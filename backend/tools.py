"""Deterministic data tools. Python mirror of app/lesson/tools.ts: numbers never come from the LLM.

Pure standard library (the matrices are tiny), so the backend installs anywhere without NumPy wheels.
"""
from __future__ import annotations

import math
import random
from typing import Dict, List, Sequence

# Toy 4-d embeddings. Axes: [living thing, place/object, function word, refers-back pronoun].
TOY: Dict[str, List[float]] = {
    "the": [0, 0, 1, 0], "animal": [1, 0, 0, 0], "didn't": [0, 0, 1, 0], "cross": [0.2, 0.3, 0, 0],
    "road": [0, 1, 0, 0], "because": [0, 0, 1, 0], "it": [0.3, 0.35, 0, 1], "was": [0, 0, 1, 0],
    "tired": [0.7, 0, 0, 0],
}
# Hand-set toy W_Q: a pronoun's query points at the "living thing" axis. W_K is the identity.
WQ = [[1, 0, 0, 0], [0, 1, 0, 0], [0, 0, 1, 0], [2.5, 0, 0, 0]]


def _softmax(row: Sequence[float]) -> List[float]:
    m = max(row)
    e = [math.exp(v - m) for v in row]
    s = sum(e)
    return [v / s for v in e]


def _hash_vec(word: str) -> List[float]:
    """Same FNV-style hash as tools.ts so unknown words get the same small vector on both sides."""
    h = 2166136261
    for ch in word:
        h = ((h ^ ord(ch)) * 16777619) & 0xFFFFFFFF
    out = []
    for _ in range(4):
        h = ((h ^ (h >> 15)) * 2246822519) & 0xFFFFFFFF
        out.append(h / 4294967295 * 0.3)
    return out


def _vec(word: str) -> List[float]:
    return TOY.get(word.lower(), None) or _hash_vec(word)


def attention_tool(tokens: List[str], scale: float = 1.6) -> Dict:
    """softmax(Q·Kᵀ/√d_k) with Q = X·W_Q and K = X. Rows sum to 1. Illustrative, not a trained model."""
    tokens = [str(t)[:24] for t in tokens][:12] or ["a", "b"]
    X = [[v * scale for v in _vec(t)] for t in tokens]
    Q = [[sum(x[i] * WQ[i][j] for i in range(4)) for j in range(4)] for x in X]
    dk = math.sqrt(4)
    matrix = [_softmax([sum(q[i] * k[i] for i in range(4)) / dk for k in X]) for q in Q]
    return {"kind": "matrix", "tokens": tokens, "matrix": [[round(v, 4) for v in r] for r in matrix],
            "note": "Toy 4-d embeddings; hand-set W_Q (a pronoun queries the 'living thing' axis), K = X"}


def scaling_tool(dims: Sequence[int] = (4, 16, 64, 256), keys: int = 8, trials: int = 40) -> Dict:
    """Mean largest softmax weight vs key dimension, with and without 1/√d_k. Real computation, seeded."""
    rng = random.Random(12345)

    def avg_max(d: int, scaled: bool) -> float:
        tot = 0.0
        for _ in range(trials):
            q = [rng.gauss(0, 1) for _ in range(d)]
            logits = [sum(qi * rng.gauss(0, 1) for qi in q) / (math.sqrt(d) if scaled else 1) for _ in range(keys)]
            tot += max(_softmax(logits))
        return round(tot / trials, 3)

    return {"kind": "series", "note": f"Mean of the largest softmax weight over {trials} trials, {keys} random keys",
            "series": [{"name": "unscaled", "points": [{"x": d, "y": avg_max(d, False)} for d in dims]},
                       {"name": "scaled by √d_k", "points": [{"x": d, "y": avg_max(d, True)} for d in dims]}]}


def embedding_tool(groups: Dict[str, List[str]]) -> Dict:
    """Deterministic 2-D layout: one cluster per group around a fixed centre (illustrative, not trained)."""
    names = list(groups)[:6]
    points = []
    for gi, g in enumerate(names):
        a = gi / max(len(names), 1) * math.pi * 2 + 0.6
        cx, cy = math.cos(a) * 3, math.sin(a) * 3
        words = [str(w)[:40] for w in groups[g]][:10]
        for i, label in enumerate(words):
            b = i / max(len(words), 1) * math.pi * 2
            points.append({"label": label, "group": str(g)[:40], "x": round(cx + math.cos(b) * 0.9, 4),
                           "y": round(cy + math.sin(b) * 0.9, 4)})
    return {"kind": "points", "points": points[:60], "note": "Illustrative 2-D layout, not a trained embedding"}
