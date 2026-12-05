"""Deterministic data tools (NumPy). Python mirror of app/lesson/tools.ts: numbers never come from the LLM."""
from __future__ import annotations

from typing import Dict, List

import numpy as np


def attention_tool(tokens: List[str], d: int = 4, seed: int = 7) -> Dict:
    """softmax(Q K^T / sqrt(d)) on seeded toy embeddings. Rows sum to 1. Illustrative, not a trained model."""
    rng = np.random.default_rng(seed)
    n = len(tokens)
    x = rng.normal(size=(n, d))
    wq, wk = rng.normal(size=(d, d)), rng.normal(size=(d, d))
    s = (x @ wq) @ (x @ wk).T / np.sqrt(d)
    s -= s.max(axis=1, keepdims=True)
    w = np.exp(s)
    w /= w.sum(axis=1, keepdims=True)
    return {"kind": "matrix", "tokens": tokens, "matrix": np.round(w, 4).tolist(),
            "note": "Toy embeddings with random projections; illustrates the mechanism only."}
