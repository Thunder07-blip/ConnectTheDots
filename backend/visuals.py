"""Visual blocks on the server: validation (Python mirror of app/lesson/validate.ts), tool-ref resolution
(numbers come from tools.py, never the model) and deterministic visual builders from the graph."""
from __future__ import annotations

import re
from typing import Any, Dict, List, Optional, Tuple

from .tools import attention_tool, embedding_tool, scaling_tool

KINDS = {"token", "vector", "weight", "op", "loss", "focus", "known", "neutral"}
LIMITS = {"flowNodes": 8, "labelChars": 28, "tokens": 12, "points": 60, "steps": 6, "equationChars": 600,
          "series": 4, "seriesPoints": 60}
ILLUSTRATIONS = {"attention_spotlight", "token_to_vector", "qkv_library"}
_BAD_TEX = re.compile(r"\\(?!htmlClass\b)(?:href|url|includegraphics|input|write|def|newcommand|html(?:Id|Style|Data))\b")
_TERM = re.compile(r"^t-[a-z0-9-]{1,24}$")


def _s(v: Any, mx: int = 2000) -> bool:
    return isinstance(v, str) and 0 < len(v) <= mx


def _num(v: Any) -> bool:
    return isinstance(v, (int, float)) and not isinstance(v, bool) and v == v and abs(v) != float("inf")


def resolve_refs(blocks: List[Dict[str, Any]]) -> Dict[str, Any]:
    """Compute every number a visual needs. The model may name tokens or word groups; tools do the maths."""
    out: Dict[str, Any] = {}
    for i, b in enumerate(blocks):
        t = b.get("t")
        if t == "heatmap":
            tokens = [str(x) for x in (b.get("tokens") or [])][:LIMITS["tokens"]]
            if len(tokens) < 2:
                tokens = ["The", "animal", "didn't", "cross", "the", "road", "because", "it", "was", "tired"]
            ref = f"tool:attn_{i}"
            out[ref] = attention_tool(tokens)
            b["matrix_ref"] = ref
            b.pop("matrix", None)
            b.pop("tokens", None)
        elif t == "embedding_scatter":
            clusters = b.pop("clusters", None)
            if not isinstance(clusters, dict) or not clusters:
                clusters = {"Animals": ["cat", "dog", "horse", "tiger"], "Vehicles": ["car", "bus", "train", "truck"],
                            "Royalty": ["king", "queen", "prince"]}
            ref = f"tool:emb_{i}"
            out[ref] = embedding_tool({str(k): list(v) if isinstance(v, list) else [] for k, v in clusters.items()})
            b["points_ref"] = ref
            b["groups"] = list(clusters)[:6]
            b.pop("points", None)
        elif t == "chart" and (b.get("series_ref") or not (b.get("chart") or {}).get("series")):
            ref = f"tool:scale_{i}"
            out[ref] = scaling_tool()
            b["series_ref"] = ref
            b.setdefault("chart", {}).setdefault("kind", "line")
            b["chart"].setdefault("xLabel", "key dimension d_k")
            b["chart"].setdefault("yLabel", "largest softmax weight")
    return out


def visual_error(b: Dict[str, Any], tools: Dict[str, Any]) -> Optional[str]:
    t = b.get("t")
    if not _s(b.get("id"), 64) or not _s(b.get("alt"), 600):
        return "visual needs id and alt text"
    if t == "flow":
        nodes, edges = b.get("nodes"), b.get("edges")
        if not isinstance(nodes, list) or not 0 < len(nodes) <= LIMITS["flowNodes"]:
            return f"flow needs 1 to {LIMITS['flowNodes']} nodes"
        ids = set()
        for n in nodes:
            if not isinstance(n, dict) or not _s(n.get("id"), 40) or not _s(n.get("label"), LIMITS["labelChars"]):
                return f"node label must be 1 to {LIMITS['labelChars']} chars"
            if n["id"] in ids:
                return f"duplicate node id {n['id']}"
            if n.get("kind") not in KINDS:
                n["kind"] = "neutral"
            ids.add(n["id"])
        if not isinstance(edges, list) or len(edges) > 20:
            return "flow edges invalid"
        for e in edges:
            if not isinstance(e, dict) or e.get("from") not in ids or e.get("to") not in ids or e["from"] == e["to"]:
                return "edge references unknown node"
        return None
    if t == "equation":
        latex = b.get("latex")
        if not _s(latex, LIMITS["equationChars"]):
            return "latex missing or too long"
        if _BAD_TEX.search(latex):
            return "disallowed latex command"
        if any(not _TERM.match(m) for m in re.findall(r"\\htmlClass\{([^}]*)\}", latex)):
            return "bad term class"
        steps = b.get("steps")
        if not isinstance(steps, list) or not 0 < len(steps) <= LIMITS["steps"]:
            return "equation needs steps"
        for s in steps:
            if not isinstance(s, dict) or not _s(s.get("caption"), 200) or not isinstance(s.get("highlight"), list) \
                    or not all(isinstance(h, str) and _TERM.match(h) for h in s["highlight"]):
                return "bad equation step"
        return None
    if t == "heatmap":
        r = tools.get(b.get("matrix_ref", ""))
        return None if r and r.get("kind") == "matrix" else "unresolved matrix_ref"
    if t == "embedding_scatter":
        r = tools.get(b.get("points_ref", ""))
        return None if r and r.get("kind") == "points" and r["points"] else "unresolved points_ref"
    if t == "chart":
        c = b.get("chart") or {}
        if c.get("kind") not in ("line", "bar"):
            return "chart kind must be line or bar"
        if b.get("series_ref"):
            r = tools.get(b["series_ref"])
            return None if r and r.get("kind") == "series" else "unresolved series_ref"
        series = c.get("series")
        if not isinstance(series, list) or not 0 < len(series) <= LIMITS["series"]:
            return "chart series invalid"
        for s in series:
            pts = s.get("points") if isinstance(s, dict) else None
            if not _s(s.get("name") if isinstance(s, dict) else None, 40) or not isinstance(pts, list) \
                    or not 0 < len(pts) <= LIMITS["seriesPoints"] \
                    or not all(isinstance(p, dict) and _num(p.get("y")) and (_num(p.get("x")) or _s(p.get("x"), 30)) for p in pts):
                return "bad series"
        return None
    if t == "vector_demo":
        p = b.get("props") or {}
        ok = b.get("template") == "vector_similarity" and all(
            isinstance(p.get(k), list) and len(p[k]) == 2 and all(_num(x) for x in p[k]) for k in ("a", "b"))
        return None if ok else "bad vector props"
    if t == "pipeline":
        steps = b.get("steps")
        if not isinstance(steps, list) or not 0 < len(steps) <= LIMITS["steps"]:
            return f"pipeline needs 1 to {LIMITS['steps']} steps"
        for s in steps:
            if not isinstance(s, dict) or not _s(s.get("title"), 60) or not _s(s.get("text"), 400):
                return "bad pipeline step"
            if "items" in s and (not isinstance(s["items"], list) or len(s["items"]) > 10):
                return "bad pipeline items"
        return None
    if t == "illustration":
        return None if b.get("template") in ILLUSTRATIONS else "unknown illustration template"
    return f"unknown visual type {t}"


def clean_visuals(blocks: List[Dict[str, Any]]) -> Tuple[List[Dict[str, Any]], Dict[str, Any], List[str]]:
    """Resolve refs, then degrade invalid visuals to fallback cards (their alt text still teaches)."""
    tools = resolve_refs(blocks)
    out, issues = [], []
    for b in blocks:
        if b.get("t") in VISUAL_TYPES:
            err = visual_error(b, tools)
            if err:
                issues.append(f"{b.get('id', '?')}: {err}")
                out.append({"t": "fallback", "id": str(b.get("id") or "visual")[:64], "title": b.get("title"),
                            "alt": b.get("alt") if _s(b.get("alt"), 600) else "This visual could not be shown.",
                            "reason": err})
                continue
        out.append(b)
    return out, tools, issues


VISUAL_TYPES = {"flow", "equation", "heatmap", "embedding_scatter", "chart", "vector_demo", "pipeline", "illustration"}


def neighbourhood_flow(ctx: Dict[str, Any]) -> Optional[Dict[str, Any]]:
    """Deterministic 'where this concept sits' diagram from graph context: anchors/prerequisites → concept → next."""
    c = ctx["current"]
    nodes: List[Dict[str, Any]] = []
    edges: List[Dict[str, Any]] = []

    def short(s: str) -> str:
        return s if len(s) <= LIMITS["labelChars"] else s[: LIMITS["labelChars"] - 1] + "…"

    seen = {c["id"]}
    for a in ctx.get("anchors", [])[:3]:
        if a["id"] in seen:
            continue
        seen.add(a["id"])
        nodes.append({"id": a["id"], "label": short(a["name"]), "kind": "known", "hint": "You know this",
                      "shape": a.get("link", ""), "math": f"level: {a.get('level', 'known')}"})
    for m in ctx.get("missing_prerequisites", [])[: max(0, 4 - len(nodes))]:
        if m["id"] in seen:
            continue
        seen.add(m["id"])
        nodes.append({"id": m["id"], "label": short(m["name"]), "kind": "neutral", "hint": "Prerequisite, not yet secure",
                      "shape": "direct prerequisite", "math": f"status: {m.get('status', '')}"})
    prereq_ids = [n["id"] for n in nodes]
    nodes.append({"id": c["id"], "label": short(c["name"]), "kind": "focus", "hint": "Today's concept",
                  "shape": f"difficulty {c.get('difficulty', '?')}/5", "math": f"action: {c.get('action', 'learn')}"})
    for u in ctx.get("upcoming", [])[:2]:
        if u["id"] in seen:
            continue
        seen.add(u["id"])
        nodes.append({"id": u["id"], "label": short(u["name"]), "kind": "op", "hint": "Unlocked next",
                      "shape": "coming up in your path", "math": "next step"})
        edges.append({"from": c["id"], "to": u["id"], "style": "dashed"})
    edges = [{"from": p, "to": c["id"]} for p in prereq_ids] + edges
    if len(nodes) < 2:
        return None
    return {"t": "flow", "id": f"map-{c['id']}"[:64], "title": "Where this concept sits in your graph",
            "alt": f"{c['name']} builds on " + (", ".join(n['label'] for n in nodes if n['id'] in prereq_ids) or "everyday intuition")
                   + " and unlocks the next steps in your path.",
            "depths": ["intuition", "architecture", "math"], "nodes": nodes[: LIMITS["flowNodes"]], "edges": edges}


# ---- curated lesson: self-attention (port of app/lesson/sampleLesson.ts, the J4 output shape) -------------
SENTENCE = ["The", "animal", "didn't", "cross", "the", "road", "because", "it", "was", "tired"]


def self_attention_lesson(anchors: List[str]) -> List[Dict[str, Any]]:
    known = anchors or ["Embeddings", "Vector spaces"]
    return [
        {"t": "p", "text": "Step 1: Connect to what you know. Every token already becomes a vector. Today we let those vectors look at each other."},
        {"t": "connect", "known": known, "target": "Self-attention",
         "limit": "Attention is not cosine similarity between raw embeddings. The model first learns separate projections (Query, Key, Value), so what a token looks for can differ from what it offers."},
        {"t": "illustration", "id": "ill-1", "title": "The picture", "template": "attention_spotlight",
         "alt": "In 'The animal didn't cross the road because it was tired', the word 'it' attends mostly to 'animal'.",
         "caption": "Which earlier word does “it” point to? Attention computes that for every token at once."},
        {"t": "levels", "active": 1},
        {"t": "pipeline", "id": "pl-1", "title": "From text to vectors (what you already know)",
         "alt": "Text is split into tokens, mapped to ids, then to embedding vectors.",
         "steps": [{"title": "Text", "text": "The model receives raw text.", "items": ["The animal didn't cross the road"]},
                   {"title": "Tokens", "text": "The text is split into tokens.", "items": SENTENCE[:6]},
                   {"title": "Vectors", "text": "Each token id looks up a vector. This is the matrix X, shape n × d_model.",
                    "items": ["x₁", "x₂", "x₃", "x₄", "x₅", "x₆"]}]},
        {"t": "illustration", "id": "ill-2", "title": "Three roles per token", "template": "qkv_library",
         "alt": "Query asks what a token is looking for, Key says what it offers, Value is what it contributes."},
        {"t": "flow", "id": "fl-1", "title": "Inside one attention head",
         "alt": "Embeddings X are projected to Q, K and V. Q and K give scores, softmax turns scores into weights, weights combine V into the output.",
         "depths": ["intuition", "architecture", "math"],
         "nodes": [
             {"id": "x", "label": "Token vectors X", "kind": "vector", "hint": "One vector per token", "shape": "n × d_model", "math": "X"},
             {"id": "q", "label": "Query", "kind": "token", "hint": "What am I looking for?", "shape": "n × d_k", "math": "Q = X·W_Q"},
             {"id": "k", "label": "Key", "kind": "weight", "hint": "What do I offer?", "shape": "n × d_k", "math": "K = X·W_K"},
             {"id": "v", "label": "Value", "kind": "op", "hint": "What do I contribute?", "shape": "n × d_v", "math": "V = X·W_V"},
             {"id": "s", "label": "Scores", "kind": "weight", "hint": "How well does each pair match?", "shape": "n × n", "math": "Q·Kᵀ / √d_k"},
             {"id": "w", "label": "Softmax weights", "kind": "weight", "hint": "Turn scores into shares of attention", "shape": "n × n, rows sum to 1", "math": "softmax(scores)"},
             {"id": "o", "label": "Output", "kind": "loss", "hint": "A context-aware vector per token", "shape": "n × d_v", "math": "weights · V"}],
         "edges": [{"from": "x", "to": "q"}, {"from": "x", "to": "k"}, {"from": "x", "to": "v"}, {"from": "q", "to": "s"},
                   {"from": "k", "to": "s"}, {"from": "s", "to": "w"}, {"from": "w", "to": "o"},
                   {"from": "v", "to": "o", "style": "dashed"}]},
        {"t": "equation", "id": "eq-1", "title": "The attention equation", "alt": "Attention(Q, K, V) = softmax(Q Kᵀ / √d_k) V",
         "latex": "\\mathrm{Attention}(\\htmlClass{t-q}{Q},\\htmlClass{t-k}{K},\\htmlClass{t-v}{V})=\\htmlClass{t-sm}{\\mathrm{softmax}}\\left(\\frac{\\htmlClass{t-q}{Q}\\htmlClass{t-k}{K}^{T}}{\\htmlClass{t-sc}{\\sqrt{d_k}}}\\right)\\htmlClass{t-v}{V}",
         "steps": [{"caption": "Compare every Query with every Key to get match scores.", "highlight": ["t-q", "t-k"]},
                   {"caption": "Divide by √d_k so scores don't grow with dimension and saturate the softmax.", "highlight": ["t-sc"]},
                   {"caption": "Softmax turns each row of scores into weights that sum to 1.", "highlight": ["t-sm"]},
                   {"caption": "Use the weights to blend the Value vectors.", "highlight": ["t-v"]}]},
        {"t": "heatmap", "id": "hm-1", "title": "Attention weights for one sentence",
         "alt": "A 10 by 10 matrix of attention weights; the row for 'it' has its largest weight on 'animal'.",
         "tokens": SENTENCE, "focus": "it"},
        {"t": "vector_demo", "id": "vd-1", "title": "Why a dot product measures match", "template": "vector_similarity",
         "props": {"a": [2, 1], "b": [1.5, 2]}, "alt": "Two draggable vectors showing dot product and cosine similarity."},
        {"t": "chart", "id": "ch-1", "title": "Why scale by √d_k",
         "alt": "Without scaling, the largest softmax weight approaches 1 as dimension grows; with scaling it stays moderate.",
         "series_ref": "scaling", "chart": {"kind": "line", "xLabel": "key dimension d_k", "yLabel": "largest softmax weight"}},
        {"t": "code", "title": "self_attention.py",
         "code": "scores = Q @ K.transpose(-2, -1) / math.sqrt(d_k)\nweights = scores.softmax(dim=-1)   # each row sums to 1\noutput = weights @ V               # (batch, n, d_v)"},
        {"t": "p", "text": "Consolidate: self-attention turns static embeddings into context-aware vectors. Every token asks (Query), every token advertises (Key), and each token's output is a weighted blend of everyone's Values."},
    ]
