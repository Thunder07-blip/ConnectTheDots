"""
graph_engine.py  --  ConnectTheDots AI: Graph Engine
=====================================================

Responsibility (and ONLY this):  "What must THIS learner learn, in what order,
and which facts about the graph may the LLM rely on?"

It does NOT generate explanations (Gemini), retrieve documents (vector search),
or persist anything (PostgreSQL).  It is a pure, deterministic, read-only
function of  (graph, learner state, target, options).

Public surface
--------------
    engine = GraphEngine.from_json("graph.json")          # validates on load
    plan   = engine.plan("transformer_architecture", learner)
    plan.to_frontend()                                    # full roadmap for the UI
    ctx    = engine.build_llm_context("self_attention", learner, plan=plan)
    ctx.to_prompt()                                       # compact block for Gemini

Two different outputs on purpose
--------------------------------
  * LearningPlan  -> canonical, COMPLETE chain. Shown on the frontend, persisted.
  * LLMContext    -> small, token-budgeted WINDOW around one step. Fed to Gemini.
The LLM never sees (and never decides) the whole chain; it personalises HOW a
step is explained, never WHICH prerequisites exist.

Design rules (from GRAPH_DOCUMENTATION.md)
------------------------------------------
  * Only PREREQUISITE_OF edges define learning order.
  * Other relations (PART_OF, EXTENDS, USED_IN, ALTERNATIVE_TO) are context /
    analogy hooks only.
  * Every prerequisite must be verified; knowing one does not imply another.
  * Self-reported knowledge is NOT knowledge until verified.

Only the Python standard library is required.
"""

from __future__ import annotations

import difflib
import heapq
import json
import math
import re
from dataclasses import dataclass, field, fields, is_dataclass
from datetime import datetime, timedelta, timezone
from enum import Enum, IntEnum
from pathlib import Path
from typing import (Any, Dict, Iterable, List, Mapping, Optional, Sequence,
                    Set, Tuple, Union)

__all__ = [
    "GraphEngine", "LearnerState", "ConceptState", "Mastery", "PlanOptions",
    "LearningPlan", "PathStep", "Stage", "EnrichmentItem", "LLMContext",
    "Resolution", "ValidationReport", "Status",
    "GraphError", "GraphValidationError", "UnknownConceptError",
    "PREREQ", "PART_OF", "EXTENDS", "ALTERNATIVE_TO", "USED_IN", "RELATIONS",
]

# --------------------------------------------------------------------------- #
# Constants                                                                    #
# --------------------------------------------------------------------------- #

PREREQ = "PREREQUISITE_OF"
PART_OF = "PART_OF"
EXTENDS = "EXTENDS"
ALTERNATIVE_TO = "ALTERNATIVE_TO"
USED_IN = "USED_IN"
RELATIONS: Tuple[str, ...] = (PREREQ, PART_OF, EXTENDS, ALTERNATIVE_TO, USED_IN)

#: progressive-depth layers of one concept lesson (a short *concept chain* is
#: not a short *lesson*: each concept is taught through these layers).
DEPTH_LAYERS: Tuple[str, ...] = (
    "intuition", "concept", "architecture", "mathematics", "implementation")

#: Convenience aliases -> concept id.  Applied only if the id exists in the graph.
DEFAULT_ALIASES: Dict[str, str] = {
    "qkv": "query_key_value", "q k v": "query_key_value",
    "query key value": "query_key_value",
    "transformer": "transformer_architecture",
    "transformers": "transformer_architecture",
    "attention": "attention_mechanism", "backprop": "backpropagation",
    "mha": "multi_head_attention", "pe": "positional_encoding",
    "layernorm": "layer_normalization", "layer norm": "layer_normalization",
    "batchnorm": "batch_normalization", "batch norm": "batch_normalization",
    "bn": "batch_normalization", "convnet": "cnn", "convnets": "cnn",
    "llms": "llm", "large language model": "llm",
    "large language models": "llm", "rl": "reinforcement_learning",
    "residual": "residual_connections", "skip connections": "residual_connections",
    "skip connection": "residual_connections", "word embeddings": "embeddings",
    "word embedding": "embeddings", "embedding": "embeddings",
    "next word prediction": "next_token_prediction",
    "feed forward network": "ffn", "feed forward": "ffn",
    "kv caching": "kv_cache", "adam optimizer": "adam",
}


# --------------------------------------------------------------------------- #
# Exceptions                                                                   #
# --------------------------------------------------------------------------- #

class GraphError(Exception):
    """Base class for all engine errors."""


class GraphValidationError(GraphError):
    def __init__(self, message: str, report: "ValidationReport"):
        super().__init__(message)
        self.report = report


class UnknownConceptError(GraphError):
    """A concept id/name could not be resolved. `.suggestions` helps the UI ask."""

    def __init__(self, query: str, suggestions: Sequence[Tuple[str, str, float]] = ()):
        self.query = query
        self.suggestions = list(suggestions)
        hint = ""
        if self.suggestions:
            hint = " Did you mean: " + ", ".join(f"{i} ({n})" for i, n, _ in self.suggestions[:3]) + "?"
        super().__init__(f"Unknown or ambiguous concept {query!r}.{hint}")


# --------------------------------------------------------------------------- #
# Small helpers                                                                #
# --------------------------------------------------------------------------- #

def _norm_key(text: str) -> str:
    return re.sub(r"[^a-z0-9]+", " ", str(text).lower()).strip()


def _aware(dt: Optional[datetime]) -> Optional[datetime]:
    if dt is None:
        return None
    return dt.replace(tzinfo=timezone.utc) if dt.tzinfo is None else dt


def _parse_dt(value: Any) -> Optional[datetime]:
    if value is None or value == "":
        return None
    if isinstance(value, datetime):
        return _aware(value)
    if isinstance(value, str):
        try:
            return _aware(datetime.fromisoformat(value.strip().replace("Z", "+00:00")))
        except ValueError:
            return None
    return None


def _plain(obj: Any) -> Any:
    """Recursively convert dataclasses / enums / datetimes into JSON-safe values."""
    if is_dataclass(obj) and not isinstance(obj, type):
        return {f.name: _plain(getattr(obj, f.name)) for f in fields(obj)}
    if isinstance(obj, Enum):
        return obj.name.lower() if isinstance(obj, IntEnum) else obj.value
    if isinstance(obj, datetime):
        return obj.isoformat()
    if isinstance(obj, Mapping):
        return {str(k): _plain(v) for k, v in obj.items()}
    if isinstance(obj, (list, tuple, set, frozenset)):
        items = sorted(obj) if isinstance(obj, (set, frozenset)) else obj
        return [_plain(v) for v in items]
    return obj


def _estimate_tokens(obj: Any) -> int:
    """Cheap, model-agnostic token estimate (~4 chars/token). Deliberately pessimistic."""
    return math.ceil(len(json.dumps(obj, ensure_ascii=False, default=str)) / 4)


# --------------------------------------------------------------------------- #
# Validation report                                                            #
# --------------------------------------------------------------------------- #

@dataclass
class ValidationReport:
    errors: List[str] = field(default_factory=list)
    warnings: List[str] = field(default_factory=list)

    @property
    def ok(self) -> bool:
        return not self.errors

    def summary(self) -> str:
        return f"{len(self.errors)} error(s), {len(self.warnings)} warning(s)"


# --------------------------------------------------------------------------- #
# Graph primitives                                                             #
# --------------------------------------------------------------------------- #

@dataclass(frozen=True)
class Node:
    id: str
    name: str
    domain: str
    difficulty: int
    definition: str


def _find_cycle(ids: Iterable[str], adj: Mapping[str, Sequence[str]]) -> Optional[List[str]]:
    """Iterative DFS cycle finder. Returns one cycle as [a, b, ..., a] or None."""
    WHITE, GREY, BLACK = 0, 1, 2
    color: Dict[str, int] = {i: WHITE for i in ids}
    for root in sorted(color):
        if color[root] != WHITE:
            continue
        stack = [(root, iter(adj.get(root, ())))]
        path = [root]
        color[root] = GREY
        while stack:
            node, it = stack[-1]
            advanced = False
            for nxt in it:
                if nxt not in color:
                    continue
                if color[nxt] == GREY:
                    return path[path.index(nxt):] + [nxt]
                if color[nxt] == WHITE:
                    color[nxt] = GREY
                    path.append(nxt)
                    stack.append((nxt, iter(adj.get(nxt, ()))))
                    advanced = True
                    break
            if not advanced:
                color[node] = BLACK
                stack.pop()
                path.pop()
    return None


# --------------------------------------------------------------------------- #
# Learner model (a separate layer keyed by the same concept ids)               #
# --------------------------------------------------------------------------- #

class Mastery(IntEnum):
    NOT_INTRODUCED = 0
    EMERGING = 1
    UNDERSTOOD = 2
    DEMONSTRATED = 3

    @classmethod
    def parse(cls, value: Any) -> "Mastery":
        if isinstance(value, Mastery):
            return value
        if isinstance(value, bool):
            raise ValueError(f"invalid mastery level: {value!r}")
        if isinstance(value, int):
            if 0 <= value <= 3:
                return cls(value)
            raise ValueError(f"invalid mastery level: {value!r}")
        if isinstance(value, str):
            key = value.strip().lower().replace("-", "_").replace(" ", "_")
            table = {
                "not_introduced": 0, "unknown": 0, "none": 0, "new": 0,
                "emerging": 1, "partial": 1, "learning": 1,
                "understood": 2, "verified": 2,
                "demonstrated": 3, "strong": 3, "mastered": 3,
            }
            if key in table:
                return cls(table[key])
        raise ValueError(f"invalid mastery level: {value!r}")


@dataclass(frozen=True)
class ConceptState:
    level: Mastery = Mastery.NOT_INTRODUCED
    confidence: float = 0.0
    verified: bool = False            # True only when backed by an assessment
    verified_at: Optional[datetime] = None

    def __post_init__(self):
        object.__setattr__(self, "level", Mastery.parse(self.level))
        c = self.confidence
        try:
            c = float(c)
        except (TypeError, ValueError):
            c = 0.0
        if math.isnan(c):
            c = 0.0
        object.__setattr__(self, "confidence", min(1.0, max(0.0, c)))
        object.__setattr__(self, "verified", bool(self.verified))
        object.__setattr__(self, "verified_at", _parse_dt(self.verified_at))


@dataclass(frozen=True)
class LearnerState:
    """Immutable mastery overlay on the global graph. All 'mutators' return a new state."""
    concepts: Mapping[str, ConceptState] = field(default_factory=dict)
    parse_issues: Tuple[str, ...] = ()

    # -- construction ------------------------------------------------------
    @classmethod
    def from_self_report(cls, concept_ids: Iterable[str],
                         level: Any = Mastery.UNDERSTOOD, confidence: float = 0.5) -> "LearnerState":
        """What an LLM extraction step produces: ids the learner CLAIMS to know (unverified)."""
        return cls().with_self_report(concept_ids, level, confidence)

    @classmethod
    def from_dict(cls, data: Optional[Mapping[str, Any]], lenient: bool = True) -> "LearnerState":
        """
        Accepts the profile shape from the project doc:
            {"concepts": {"tokens": {"level": "demonstrated", "confidence": 0.9,
                                     "verified": true, "verified_at": "2026-01-01T00:00:00Z"}}}
        A bare level ("understood") is allowed as value.  A record counts as verified only
        if `verified` is true or `source` is 'assessed'/'verified'/'evidence'.  Default: unverified.
        """
        if data is None:
            return cls()
        if not isinstance(data, Mapping):
            if lenient:
                return cls(parse_issues=("learner profile is not a mapping; ignored",))
            raise ValueError("learner profile must be a mapping")
        raw = data["concepts"] if "concepts" in data else data
        if not isinstance(raw, Mapping):
            if lenient:
                return cls(parse_issues=("'concepts' is not a mapping; ignored",))
            raise ValueError("'concepts' must be a mapping")
        out: Dict[str, ConceptState] = {}
        issues: List[str] = []
        for cid, val in raw.items():
            try:
                if isinstance(val, Mapping):
                    src = str(val.get("source", "")).lower()
                    verified = bool(val.get("verified", src in ("assessed", "verified", "evidence")))
                    out[str(cid)] = ConceptState(
                        level=Mastery.parse(val.get("level", 0)),
                        confidence=val.get("confidence", 0.0),
                        verified=verified,
                        verified_at=val.get("verified_at"))
                else:
                    out[str(cid)] = ConceptState(level=Mastery.parse(val))
            except (ValueError, TypeError) as exc:
                if not lenient:
                    raise
                issues.append(f"{cid}: {exc}; entry ignored")
        return cls(out, tuple(issues))

    # -- queries -----------------------------------------------------------
    def get(self, concept_id: str) -> Optional[ConceptState]:
        return self.concepts.get(concept_id)

    def to_dict(self) -> Dict[str, Any]:
        return {"concepts": {k: _plain(v) for k, v in sorted(self.concepts.items())}}

    # -- pure updates --------------------------------------------------------
    def with_self_report(self, concept_ids: Iterable[str], level: Any = Mastery.UNDERSTOOD,
                         confidence: float = 0.5) -> "LearnerState":
        """Add unverified claims. NEVER overwrites assessed evidence (no silent upgrades/downgrades)."""
        new = dict(self.concepts)
        for cid in concept_ids:
            existing = new.get(cid)
            if existing is not None and existing.verified:
                continue
            new[cid] = ConceptState(level=level, confidence=confidence, verified=False)
        return LearnerState(new, self.parse_issues)

    def with_assessment(self, concept_id: str, level: Any, confidence: float = 1.0,
                        at: Optional[datetime] = None) -> "LearnerState":
        """Record assessment evidence (latest evidence wins)."""
        new = dict(self.concepts)
        new[concept_id] = ConceptState(level=level, confidence=confidence, verified=True,
                                       verified_at=at or datetime.now(timezone.utc))
        return LearnerState(new, self.parse_issues)

    def without(self, concept_ids: Iterable[str]) -> "LearnerState":
        drop = set(concept_ids)
        return LearnerState({k: v for k, v in self.concepts.items() if k not in drop}, self.parse_issues)


# --------------------------------------------------------------------------- #
# Options & result types                                                       #
# --------------------------------------------------------------------------- #

class Status(str, Enum):
    KNOWN = "known"          # verified (or trusted) at/above threshold, fresh
    IMPLIED = "implied"      # no record, but prerequisite of something verified-known
    STALE = "stale"          # verified long ago -> re-check
    CLAIMED = "claimed"      # self-reported only -> verify
    PARTIAL = "partial"      # some understanding below threshold -> reinforce
    UNKNOWN = "unknown"      # learn from scratch


_ACTION = {Status.UNKNOWN: "learn", Status.PARTIAL: "reinforce",
           Status.CLAIMED: "verify", Status.STALE: "verify", Status.IMPLIED: "verify"}
_FRONTEND_STATE = {"learn": "to_learn", "reinforce": "to_reinforce", "verify": "to_verify"}


@dataclass(frozen=True)
class PlanOptions:
    known_threshold: Any = Mastery.UNDERSTOOD   # level that counts as "knows it" for prerequisites
    goal_level: Any = Mastery.UNDERSTOOD        # level at which the TARGET counts as done
    trust_self_report: bool = False             # True = treat unverified claims as known
    min_confidence: float = 0.0                 # known-level records below this -> PARTIAL
    stale_after_days: Optional[int] = None      # verified evidence older than this -> re-verify
    implied_policy: str = "skip"                # "skip": ancestors of verified knowledge are assumed known
                                                # "ignore": never assume; such ancestors are taught if the
                                                #           target reaches them through another route
    min_steps: int = 3                          # below this, add optional enrichment
    max_enrichment: int = 4
    long_path_threshold: int = 15               # above this, flag long path
    stage_size: int = 5                         # steps per roadmap stage
    max_next_topics: int = 5
    now: Optional[datetime] = None              # injectable clock (tests / determinism)

    def __post_init__(self):
        object.__setattr__(self, "known_threshold", Mastery.parse(self.known_threshold))
        object.__setattr__(self, "goal_level", Mastery.parse(self.goal_level))
        if self.known_threshold == Mastery.NOT_INTRODUCED or self.goal_level == Mastery.NOT_INTRODUCED:
            raise ValueError("thresholds must be at least 'emerging'")
        if self.implied_policy not in ("skip", "ignore"):
            raise ValueError("implied_policy must be 'skip' or 'ignore'")
        for name in ("min_steps", "max_enrichment", "long_path_threshold", "max_next_topics"):
            if getattr(self, name) < 0:
                raise ValueError(f"{name} must be >= 0")
        if self.stage_size < 1:
            raise ValueError("stage_size must be >= 1")
        if self.stale_after_days is not None and self.stale_after_days < 0:
            raise ValueError("stale_after_days must be >= 0")


@dataclass
class PathStep:
    concept_id: str
    name: str
    domain: str
    difficulty: int
    definition: str
    action: str                  # learn | reinforce | verify
    status: str
    index: int                   # 1-based position in the required path
    stage: int                   # 1-based roadmap stage
    reason: str                  # deterministic "why is this in my path"
    is_target: bool
    requires_in_path: List[str]  # direct prerequisites that come earlier in this path
    requires_known: List[str]    # direct prerequisites the learner already has (bridge anchors)
    unlocks: List[str]           # direct dependents inside this path


@dataclass
class Stage:
    index: int
    title: str
    step_ids: List[str]


@dataclass
class EnrichmentItem:
    """OPTIONAL material. Never part of the prerequisite path; safe to hide or drop."""
    concept_id: str
    name: str
    role: str        # anchor_refresh | context | comparison
    relation: str
    reason: str
    optional: bool = True


@dataclass
class LearningPlan:
    status: str                         # ok | target_known | verify_target_first
    targets: List[str]
    steps: List[PathStep]               # REQUIRED path, valid topological order
    stages: List[Stage]
    enrichment: List[EnrichmentItem]    # optional extras (non-empty mostly for short paths)
    known_in_scope: List[str]           # verified-known concepts inside the target's closure
    implied_in_scope: List[str]         # assumed-known (ancestors of verified knowledge)
    next_topics: List[str]              # within reach after this goal (<=1 prerequisite missing)
    contingency_path: List[str]         # if target verification fails: the path you'd need
    flags: List[str]
    warnings: List[str]
    depth_layers: Tuple[str, ...]
    _nodes: Dict[str, Dict[str, Any]] = field(default_factory=dict, repr=False)
    _edges: List[Dict[str, str]] = field(default_factory=list, repr=False)

    @property
    def path_ids(self) -> List[str]:
        return [s.concept_id for s in self.steps]

    def next_step(self, completed: Iterable[str] = ()) -> Optional[PathStep]:
        done = set(completed)
        return next((s for s in self.steps if s.concept_id not in done), None)

    def step(self, concept_id: str) -> Optional[PathStep]:
        return next((s for s in self.steps if s.concept_id == concept_id), None)

    def to_dict(self) -> Dict[str, Any]:
        d = _plain(self)
        d.pop("_nodes", None)
        d.pop("_edges", None)
        return d

    def to_frontend(self) -> Dict[str, Any]:
        """Complete, UI-ready roadmap: ordered stages + a graph (nodes/edges) for React Flow."""
        step_by_id = {s.concept_id: s for s in self.steps}
        return {
            "status": self.status,
            "targets": list(self.targets),
            "summary": {
                "required_steps": len(self.steps),
                "known": len(self.known_in_scope),
                "implied": len(self.implied_in_scope),
                "verification_steps": sum(1 for s in self.steps if s.action == "verify"),
            },
            "flags": list(self.flags),
            "warnings": list(self.warnings),
            "stages": [
                {"index": st.index, "title": st.title,
                 "steps": [_plain(step_by_id[i]) for i in st.step_ids]}
                for st in self.stages
            ],
            "graph": {"nodes": [dict(n) for n in self._nodes.values()],
                      "edges": [dict(e) for e in self._edges]},
            "enrichment": _plain(self.enrichment),
            "next_topics": list(self.next_topics),
            "contingency_path": list(self.contingency_path),
            "depth_layers": list(self.depth_layers),
        }


@dataclass
class Resolution:
    query: str
    status: str                                   # exact | fuzzy | ambiguous | unknown
    concept_id: Optional[str]
    candidates: List[Tuple[str, float]] = field(default_factory=list)


@dataclass
class LLMContext:
    """Compact, token-budgeted view for ONE concept. The LLM may only reference `allowed_concept_ids`."""
    task: str
    target: Optional[Dict[str, Any]]
    current: Dict[str, Any]
    progress: Optional[Dict[str, int]]
    cold_start: bool
    anchors: List[Dict[str, Any]]
    missing_prerequisites: List[Dict[str, Any]]
    unverified_claims: List[Dict[str, Any]]
    hooks: List[Dict[str, Any]]
    upcoming: List[Dict[str, Any]]
    guardrails: List[str]
    allowed_concept_ids: List[str]
    truncated: bool
    over_budget: bool
    estimated_tokens: int

    def to_dict(self) -> Dict[str, Any]:
        return _plain(self)

    def to_prompt(self) -> str:
        lines: List[str] = ["## Learning-graph context (authoritative; do not contradict)"]
        if self.target:
            lines.append(f"Learner goal: {self.target['name']} ({self.target['id']})")
        c = self.current
        lines.append(f"Current concept: {c['name']} ({c['id']}) - difficulty {c['difficulty']}/5, "
                     f"action: {c['action']}")
        if c.get("definition"):
            lines.append(f"Definition: {c['definition']}")
        if c.get("reason"):
            lines.append(f"Why it is in the path: {c['reason']}")
        if self.progress:
            lines.append(f"Progress: step {self.progress['step']} of {self.progress['of']}")
        if self.cold_start:
            lines.append("Learner has NO verified anchor knowledge near this concept.")
        if self.anchors:
            lines.append("Verified knowledge to connect FROM (use for bridges/analogies):")
            for a in self.anchors:
                lines.append(f"  - {a['name']} ({a['id']}), level {a['level']}, link: {a['link']}")
        if self.missing_prerequisites:
            lines.append("Direct prerequisites NOT yet secure (do not assume them):")
            for m in self.missing_prerequisites:
                lines.append(f"  - {m['name']} ({m['id']}): {m['status']}")
        if self.unverified_claims:
            lines.append("Learner CLAIMS but is unverified (treat as unknown): "
                         + ", ".join(f"{u['name']} ({u['id']})" for u in self.unverified_claims))
        if self.hooks:
            lines.append("Related concepts (analogy / comparison hooks, NOT prerequisites):")
            for h in self.hooks:
                known = "learner knows" if h.get("learner_knows") else "not known"
                extra = f": {h['definition']}" if h.get("definition") else ""
                lines.append(f"  - [{h['relation']}] {h['name']} ({h['id']}) - {known}{extra}")
        if self.upcoming:
            lines.append("Coming next in the path: "
                         + "; ".join(f"{u['name']}" + (f" ({u['reason']})" if u.get("reason") else "")
                                     for u in self.upcoming))
        lines.append("Rules:")
        for g in self.guardrails:
            lines.append(f"  * {g}")
        lines.append("Allowed concept ids: " + ", ".join(self.allowed_concept_ids))
        return "\n".join(lines)


# --------------------------------------------------------------------------- #
# The engine                                                                   #
# --------------------------------------------------------------------------- #

class GraphEngine:
    """Immutable after construction; safe to share across requests/threads."""

    # ---- construction ------------------------------------------------------
    def __init__(self, data: Mapping[str, Any], *, strict: bool = True,
                 aliases: Optional[Mapping[str, str]] = None):
        self.report = ValidationReport()
        self._build(data, strict)
        self._build_resolution_index(aliases or {})

    @classmethod
    def from_dict(cls, data: Mapping[str, Any], *, strict: bool = True,
                  aliases: Optional[Mapping[str, str]] = None) -> "GraphEngine":
        return cls(data, strict=strict, aliases=aliases)

    @classmethod
    def from_json(cls, path: Union[str, Path], *, strict: bool = True,
                  aliases: Optional[Mapping[str, str]] = None) -> "GraphEngine":
        p = Path(path)
        try:
            data = json.loads(p.read_text(encoding="utf-8"))
        except FileNotFoundError:
            raise GraphError(f"graph file not found: {p}") from None
        except json.JSONDecodeError as exc:
            raise GraphError(f"graph file is not valid JSON: {exc}") from None
        return cls(data, strict=strict, aliases=aliases)

    # ---- build & validate --------------------------------------------------
    def _fatal(self, message: str):
        self.report.errors.append(message)
        raise GraphValidationError(message, self.report)

    def _build(self, data: Any, strict: bool) -> None:
        rep = self.report
        if not isinstance(data, Mapping):
            self._fatal("graph data must be a JSON object")
        raw_nodes = data.get("nodes")
        raw_edges = data.get("edges", data.get("links"))
        if not isinstance(raw_nodes, list) or not raw_nodes:
            self._fatal("graph has no 'nodes' list")
        if raw_edges is None:
            raw_edges = []
        if not isinstance(raw_edges, list):
            self._fatal("'edges' must be a list")

        # nodes
        nodes: Dict[str, Node] = {}
        for i, rn in enumerate(raw_nodes):
            if not isinstance(rn, Mapping) or not isinstance(rn.get("id"), str) or not rn["id"].strip():
                rep.errors.append(f"node #{i}: missing or non-string 'id'; skipped")
                continue
            nid = rn["id"]
            if nid in nodes:
                rep.errors.append(f"duplicate node id {nid!r}; later one skipped")
                continue
            diff = rn.get("difficulty")
            if isinstance(diff, bool) or not isinstance(diff, int) or not 1 <= diff <= 5:
                numeric = isinstance(diff, (int, float)) and not isinstance(diff, bool) and not math.isnan(diff)
                fixed = min(5, max(1, round(diff))) if numeric else 3
                rep.warnings.append(f"{nid}: difficulty {diff!r} is not an int in 1..5; using {fixed}")
                diff = fixed
            for fld in ("name", "domain", "definition"):
                if not isinstance(rn.get(fld), str) or not rn.get(fld, "").strip():
                    rep.warnings.append(f"{nid}: missing/empty field {fld!r}")
            nodes[nid] = Node(
                id=nid,
                name=rn["name"] if isinstance(rn.get("name"), str) and rn["name"].strip() else nid,
                domain=rn["domain"] if isinstance(rn.get("domain"), str) and rn["domain"].strip() else "Unknown",
                difficulty=int(diff),
                definition=rn["definition"] if isinstance(rn.get("definition"), str) else "")
        if not nodes:
            self._fatal("graph has no valid nodes")
        self._nodes = nodes

        # edges
        out: Dict[str, Dict[str, List[str]]] = {r: {} for r in RELATIONS}
        inc: Dict[str, Dict[str, List[str]]] = {r: {} for r in RELATIONS}
        seen: Set[Tuple[str, str, str]] = set()
        for i, re_ in enumerate(raw_edges):
            if not isinstance(re_, Mapping):
                rep.errors.append(f"edge #{i}: not an object; skipped")
                continue
            s, t = re_.get("source"), re_.get("target")
            rel = re_.get("relation_type") or re_.get("relation") or re_.get("key")
            if rel not in RELATIONS:
                rep.errors.append(f"edge #{i} ({s}->{t}): unknown relation {rel!r}; skipped")
                continue
            if s not in nodes or t not in nodes:
                rep.errors.append(f"edge #{i} ({s}->{t}, {rel}): references unknown node; skipped")
                continue
            if s == t:
                rep.errors.append(f"edge #{i}: self-loop on {s!r} ({rel}); skipped")
                continue
            if (s, t, rel) in seen:
                rep.warnings.append(f"duplicate edge {s}-{rel}->{t}; ignored")
                continue
            seen.add((s, t, rel))
            out[rel].setdefault(s, []).append(t)
            inc[rel].setdefault(t, []).append(s)
        self._out = {r: {k: tuple(sorted(v)) for k, v in m.items()} for r, m in out.items()}
        self._in = {r: {k: tuple(sorted(v)) for k, v in m.items()} for r, m in inc.items()}
        self._edge_count = len(seen)

        # prerequisite DAG is mandatory: planning is impossible otherwise
        cyc = _find_cycle(nodes, self._out[PREREQ])
        if cyc:
            self._fatal("PREREQUISITE_OF contains a cycle: " + " -> ".join(cyc))

        # topological order (deterministic: ties by id), depth, ancestors
        indeg = {n: len(self._in[PREREQ].get(n, ())) for n in nodes}
        heap = [n for n, d in indeg.items() if d == 0]
        heapq.heapify(heap)
        topo: List[str] = []
        while heap:
            n = heapq.heappop(heap)
            topo.append(n)
            for m in self._out[PREREQ].get(n, ()):
                indeg[m] -= 1
                if indeg[m] == 0:
                    heapq.heappush(heap, m)
        assert len(topo) == len(nodes)  # guaranteed by the cycle check
        self._topo = tuple(topo)
        self._topo_index = {n: i for i, n in enumerate(topo)}
        anc: Dict[str, frozenset] = {}
        depth: Dict[str, int] = {}
        for n in topo:
            preds = self._in[PREREQ].get(n, ())
            s: Set[str] = set()
            for p in preds:
                s.add(p)
                s |= anc[p]
            anc[n] = frozenset(s)
            depth[n] = 1 + max((depth[p] for p in preds), default=-1)
        self._anc = anc
        self._depth = depth

        # soft invariants from the documentation -> warnings
        for rel in (PART_OF, EXTENDS):
            c = _find_cycle(nodes, self._out[rel])
            if c:
                rep.warnings.append(f"{rel} contains a cycle: " + " -> ".join(c))
        for a, bases in self._out[EXTENDS].items():
            for b in bases:
                if b not in anc[a]:
                    rep.warnings.append(f"EXTENDS {a}->{b}: base is not a prerequisite ancestor")
        for u, vs in self._out[PREREQ].items():
            for v in vs:
                if nodes[u].difficulty - nodes[v].difficulty > 1:
                    rep.warnings.append(f"difficulty drops by more than 1 along {u}->{v}")
        touched: Set[str] = set()
        for r in RELATIONS:
            touched.update(self._out[r])
            touched.update(self._in[r])
        iso = sorted(set(nodes) - touched)
        if iso:
            rep.warnings.append(f"isolated nodes: {', '.join(iso)}")

        if strict and rep.errors:
            raise GraphValidationError("graph failed validation: " + "; ".join(rep.errors[:5]), rep)

    # ---- resolution --------------------------------------------------------
    def _build_resolution_index(self, user_aliases: Mapping[str, str]) -> None:
        index: Dict[str, Set[str]] = {}
        for n in self._nodes.values():
            index.setdefault(_norm_key(n.id), set()).add(n.id)
            index.setdefault(_norm_key(n.name), set()).add(n.id)
        node_keys = set(index)
        for table, label in ((DEFAULT_ALIASES, "default"), (user_aliases, "user")):
            for alias, cid in table.items():
                if cid not in self._nodes:
                    if label == "user":
                        self.report.warnings.append(f"alias {alias!r} -> unknown concept {cid!r}; ignored")
                    continue
                key = _norm_key(alias)
                if not key or key in node_keys:      # real ids/names always win over aliases
                    if label == "user" and key in node_keys and index[key] != {cid}:
                        self.report.warnings.append(f"alias {alias!r} collides with a concept id/name; ignored")
                    continue
                if label == "user" or key not in index:
                    index[key] = {cid}               # user aliases override built-in ones
        self._index = index

    def resolve(self, text: str, limit: int = 5) -> Resolution:
        """Map free text / ids / names / aliases to a concept id. Never raises."""
        query = "" if text is None else str(text)
        key = _norm_key(query)
        if not key:
            return Resolution(query, "unknown", None)
        hit = self._index.get(key)
        if hit:
            if len(hit) == 1:
                return Resolution(query, "exact", next(iter(hit)), [(next(iter(hit)), 1.0)])
            return Resolution(query, "ambiguous", None, [(h, 1.0) for h in sorted(hit)][:limit])
        qtok = set(key.split())
        best: Dict[str, float] = {}
        for k, ids in self._index.items():
            ratio = difflib.SequenceMatcher(None, key, k).ratio()
            ktok = set(k.split())
            if qtok and ktok and (qtok <= ktok or ktok <= qtok):
                ratio = max(ratio, 0.7 + 0.2 * len(qtok & ktok) / max(len(qtok), len(ktok)))
            for cid in ids:
                if ratio > best.get(cid, 0.0):
                    best[cid] = ratio
        ranked = sorted(best.items(), key=lambda kv: (-kv[1], kv[0]))
        ranked = [(c, round(s, 4)) for c, s in ranked if s >= 0.6][:limit]
        if not ranked:
            return Resolution(query, "unknown", None)
        top = ranked[0]
        second = ranked[1][1] if len(ranked) > 1 else 0.0
        if top[1] >= 0.85 and top[1] - second >= 0.08:
            return Resolution(query, "fuzzy", top[0], ranked)
        return Resolution(query, "ambiguous", None, ranked)

    def resolve_many(self, texts: Iterable[str]) -> List[Resolution]:
        return [self.resolve(t) for t in texts]

    def _require(self, text: str) -> Tuple[str, Optional[str]]:
        """Return (concept_id, warning_or_None); raise UnknownConceptError otherwise."""
        if text in self._nodes:
            return text, None
        res = self.resolve(text)
        if res.concept_id:
            return res.concept_id, f"interpreted {text!r} as {res.concept_id!r} ({res.status} match)"
        raise UnknownConceptError(
            str(text), [(c, self._nodes[c].name, s) for c, s in res.candidates])

    # ---- basic graph queries ---------------------------------------------------
    def __contains__(self, concept_id: object) -> bool:
        return concept_id in self._nodes

    def __len__(self) -> int:
        return len(self._nodes)

    @property
    def num_edges(self) -> int:
        return self._edge_count

    def node(self, concept_id: str) -> Node:
        try:
            return self._nodes[concept_id]
        except KeyError:
            raise UnknownConceptError(str(concept_id)) from None

    def direct_prerequisites(self, concept_id: str) -> List[str]:
        self.node(concept_id)
        return list(self._in[PREREQ].get(concept_id, ()))

    def dependents(self, concept_id: str) -> List[str]:
        self.node(concept_id)
        return list(self._out[PREREQ].get(concept_id, ()))

    def ancestors(self, concept_id: str) -> frozenset:
        self.node(concept_id)
        return self._anc[concept_id]

    def topological_order(self) -> List[str]:
        return list(self._topo)

    def is_root(self, concept_id: str) -> bool:
        return not self.direct_prerequisites(concept_id)

    def explain_why(self, prerequisite: str, target: str) -> Optional[List[str]]:
        """Shortest PREREQUISITE_OF chain prerequisite -> ... -> target (answers "why do I need X?")."""
        a, _ = self._require(prerequisite)
        b, _ = self._require(target)
        if a == b:
            return [a]
        if a not in self._anc[b]:
            return None
        prev: Dict[str, Optional[str]] = {a: None}
        queue = [a]
        for cur in queue:
            for nxt in self._out[PREREQ].get(cur, ()):
                if nxt in prev or (nxt != b and nxt not in self._anc[b]):
                    continue
                prev[nxt] = cur
                if nxt == b:
                    chain, at = [], b
                    while at is not None:
                        chain.append(at)
                        at = prev[at]
                    return chain[::-1]
                queue.append(nxt)
        return None  # unreachable given the ancestor check

    def related(self, concept_id: str) -> List[Dict[str, str]]:
        """Non-prerequisite neighbours as role-labelled hooks (analogy / context / comparison)."""
        self.node(concept_id)
        hooks: List[Dict[str, str]] = []
        for n in self._out[EXTENDS].get(concept_id, ()):
            hooks.append({"id": n, "relation": "builds_on"})
        for n in self._in[EXTENDS].get(concept_id, ()):
            hooks.append({"id": n, "relation": "specialized_by"})
        for n in self._in[USED_IN].get(concept_id, ()):
            hooks.append({"id": n, "relation": "uses"})
        for n in self._out[PART_OF].get(concept_id, ()):
            hooks.append({"id": n, "relation": "part_of"})
        for n in self._out[USED_IN].get(concept_id, ()):
            hooks.append({"id": n, "relation": "used_in"})
        for n in self._in[PART_OF].get(concept_id, ()):
            hooks.append({"id": n, "relation": "has_part"})
        alts = set(self._out[ALTERNATIVE_TO].get(concept_id, ())) | set(self._in[ALTERNATIVE_TO].get(concept_id, ()))
        for n in sorted(alts):  # symmetric relation: check both directions
            hooks.append({"id": n, "relation": "alternative"})
        return hooks

    # ---- learner sanitising ----------------------------------------------------
    def sanitize_learner(self, learner: Union[None, LearnerState, Mapping[str, Any]]
                         ) -> Tuple[LearnerState, List[str]]:
        """Accept None / dict / LearnerState; drop ids not in the graph (LLM hallucinations); report issues."""
        if learner is None:
            state = LearnerState()
        elif isinstance(learner, LearnerState):
            state = learner
        elif isinstance(learner, Mapping):
            state = LearnerState.from_dict(learner, lenient=True)
        else:
            raise TypeError("learner must be None, a mapping, or a LearnerState")
        issues = list(state.parse_issues)
        unknown = sorted(c for c in state.concepts if c not in self._nodes)
        if unknown:
            issues.append("ignored concept ids not in the graph: " + ", ".join(unknown))
            state = LearnerState({k: v for k, v in state.concepts.items() if k in self._nodes},
                                 state.parse_issues)
        return state, issues

    # ---- status computation ----------------------------------------------------
    @staticmethod
    def _now(opts: PlanOptions) -> datetime:
        return _aware(opts.now) or datetime.now(timezone.utc)

    @staticmethod
    def _base_status(st: Optional[ConceptState], threshold: Mastery,
                     opts: PlanOptions, now: datetime) -> Status:
        if st is None or st.level == Mastery.NOT_INTRODUCED:
            return Status.UNKNOWN
        if st.level < threshold:
            return Status.PARTIAL
        if opts.min_confidence and st.confidence < opts.min_confidence:
            return Status.PARTIAL
        if not (st.verified or opts.trust_self_report):
            return Status.CLAIMED
        if (opts.stale_after_days is not None and st.verified and st.verified_at is not None
                and now - st.verified_at > timedelta(days=opts.stale_after_days)):
            return Status.STALE
        return Status.KNOWN

    def _statuses(self, learner: LearnerState, opts: PlanOptions, targets: Sequence[str],
                  now: datetime, force_unknown: frozenset = frozenset()
                  ) -> Tuple[Dict[str, Status], Set[str]]:
        status: Dict[str, Status] = {}
        for cid in self._nodes:
            if cid in force_unknown:
                status[cid] = Status.UNKNOWN
            else:
                status[cid] = self._base_status(learner.get(cid), opts.known_threshold, opts, now)
        implied: Set[str] = set()
        if opts.implied_policy == "skip":
            known = [c for c, s in status.items() if s is Status.KNOWN]
            for k in known:
                implied |= self._anc[k]
            implied = {c for c in implied
                       if status[c] is Status.UNKNOWN and learner.get(c) is None
                       and c not in force_unknown}
            for c in implied:
                status[c] = Status.IMPLIED
        # targets use the (possibly stricter) goal level
        for t in targets:
            if t in force_unknown:
                continue
            was_implied = status[t] is Status.IMPLIED
            s = self._base_status(learner.get(t), opts.goal_level, opts, now)
            if s is Status.UNKNOWN and was_implied:
                s = Status.IMPLIED  # kept: becomes a quick verification, never silently "done"
            status[t] = s
        return status, implied

    # ---- planning ----------------------------------------------------------------
    def _children(self, cid: str, status: Mapping[str, Status]) -> List[str]:
        # Optimistic planning: we only look below nodes the learner must (re)learn.
        # Claimed / stale / implied-target nodes are verified first; if verification
        # fails the learner state changes and a replan expands them.
        if status[cid] not in (Status.UNKNOWN, Status.PARTIAL):
            return []
        kids = self._in[PREREQ].get(cid, ())
        return sorted(kids, key=lambda k: (self._nodes[k].difficulty, k))

    def _collect(self, targets: Sequence[str], status: Mapping[str, Status]) -> List[str]:
        """Iterative DFS post-order => valid topological order with 'just-in-time' locality:
        each prerequisite is taught right before what needs it, easier branches first."""
        target_set = set(targets)

        def include(c: str) -> bool:
            s = status[c]
            if s is Status.KNOWN:
                return False
            if s is Status.IMPLIED and c not in target_set:
                return False
            return True

        visited: Set[str] = set()
        order: List[str] = []
        for t in targets:
            if t in visited or not include(t):
                continue
            visited.add(t)
            stack = [(t, iter(self._children(t, status)))]
            while stack:
                node, it = stack[-1]
                for c in it:
                    if c in visited or not include(c):
                        continue
                    visited.add(c)
                    stack.append((c, iter(self._children(c, status))))
                    break
                else:
                    order.append(node)
                    stack.pop()
        return self._enforce_topology(order)

    def _enforce_topology(self, order: List[str]) -> List[str]:
        """Stable fix-up: a node that is only verified (not expanded) may be a prerequisite of
        another scheduled node (multi-target plans). Guarantee prerequisites always come first.
        An already-valid order is returned unchanged."""
        inset = set(order)
        pos = {c: i for i, c in enumerate(order)}
        result: List[str] = []
        done: Set[str] = set()
        for root in order:
            if root in done:
                continue
            done.add(root)
            stack = [(root, iter(sorted((p for p in self._in[PREREQ].get(root, ()) if p in inset),
                                        key=pos.__getitem__)))]
            while stack:
                node, it = stack[-1]
                for p in it:
                    if p in done:
                        continue
                    done.add(p)
                    stack.append((p, iter(sorted((q for q in self._in[PREREQ].get(p, ()) if q in inset),
                                                 key=pos.__getitem__))))
                    break
                else:
                    result.append(node)
                    stack.pop()
        return result

    def plan(self, target: Union[str, Sequence[str]],
             learner: Union[None, LearnerState, Mapping[str, Any]] = None,
             options: Optional[PlanOptions] = None) -> LearningPlan:
        """Build the complete, personalised learning chain. Pure and deterministic."""
        opts = options or PlanOptions()
        now = self._now(opts)
        raw_targets = [target] if isinstance(target, str) else list(target)
        if not raw_targets:
            raise ValueError("at least one target concept is required")
        warnings: List[str] = []
        targets: List[str] = []
        for rt in raw_targets:
            cid, w = self._require(rt)
            if w:
                warnings.append(w)
            if cid not in targets:
                targets.append(cid)
        state, issues = self.sanitize_learner(learner)
        warnings.extend(issues)

        status, implied = self._statuses(state, opts, targets, now)
        order = self._collect(targets, status)

        # status of the chain
        flags: List[str] = []
        contingency: List[str] = []
        if not order:
            plan_status = "target_known"
        elif (all(c in targets and status[c] in (Status.CLAIMED, Status.STALE, Status.IMPLIED)
                  for c in order)):
            plan_status = "verify_target_first"
            forced = frozenset(order)
            st2, _ = self._statuses(state, opts, targets, now, force_unknown=forced)
            contingency = self._collect(targets, st2)
        else:
            plan_status = "ok"

        steps = self._make_steps(order, targets, status, state, opts, now)
        stages = self._make_stages(steps, opts.stage_size)
        for s in steps:
            s.stage = next(st.index for st in stages if s.concept_id in st.step_ids)

        # scope bookkeeping
        closure: Set[str] = set(targets)
        for t in targets:
            closure |= self._anc[t]
        known_scope = sorted((c for c in closure if status[c] is Status.KNOWN),
                             key=lambda c: (self._topo_index[c]))
        implied_scope = sorted((c for c in closure if status[c] is Status.IMPLIED and c not in order),
                               key=lambda c: (self._topo_index[c]))

        # flags
        if any(s.action == "verify" for s in steps):
            flags.append("contains_verification_steps")
        if any(v.level >= opts.known_threshold and not v.verified for v in state.concepts.values()):
            flags.append("has_unverified_claims")
        if plan_status == "ok":
            if len(steps) < opts.min_steps:
                flags.append("short_path")
            if len(steps) > opts.long_path_threshold:
                flags.append("long_path")
            direct = {p for s in steps for p in s.requires_known}
            if not known_scope and not implied_scope and not direct:
                flags.append("cold_start")

        enrichment: List[EnrichmentItem] = []
        if plan_status == "ok" and "short_path" in flags:
            enrichment = self._enrichment(targets, set(order), status, opts)

        next_topics = self._next_topics(targets, set(order), status, opts)

        # frontend graph payload
        nodes_payload: Dict[str, Dict[str, Any]] = {}
        for s in steps:
            nodes_payload[s.concept_id] = {
                "id": s.concept_id, "name": s.name, "domain": s.domain, "difficulty": s.difficulty,
                "state": _FRONTEND_STATE[s.action], "role": "target" if s.is_target else "step",
                "step_index": s.index}
        for t in targets:
            if t not in nodes_payload:
                n = self._nodes[t]
                nodes_payload[t] = {"id": t, "name": n.name, "domain": n.domain,
                                    "difficulty": n.difficulty, "state": "known",
                                    "role": "target", "step_index": None}
        for s in steps:
            for a in s.requires_known:
                if a not in nodes_payload:
                    n = self._nodes[a]
                    nodes_payload[a] = {"id": a, "name": n.name, "domain": n.domain,
                                        "difficulty": n.difficulty,
                                        "state": "known" if status[a] is Status.KNOWN else "implied",
                                        "role": "anchor", "step_index": None}
        edges_payload = [{"source": u, "target": v, "relation_type": PREREQ}
                         for u in sorted(nodes_payload, key=lambda c: self._topo_index[c])
                         for v in self._out[PREREQ].get(u, ()) if v in nodes_payload]

        return LearningPlan(
            status=plan_status, targets=targets, steps=steps, stages=stages,
            enrichment=enrichment, known_in_scope=known_scope, implied_in_scope=implied_scope,
            next_topics=next_topics, contingency_path=contingency, flags=flags,
            warnings=warnings, depth_layers=DEPTH_LAYERS,
            _nodes=nodes_payload, _edges=edges_payload)

    # ---- plan helpers --------------------------------------------------------------
    def _make_steps(self, order: Sequence[str], targets: Sequence[str],
                    status: Mapping[str, Status], state: LearnerState,
                    opts: PlanOptions, now: datetime) -> List[PathStep]:
        in_path = set(order)
        pos = {c: i for i, c in enumerate(order)}
        known_ids = [c for c, s in status.items() if s is Status.KNOWN]
        steps: List[PathStep] = []
        for i, cid in enumerate(order):
            n = self._nodes[cid]
            st = status[cid]
            action = _ACTION[st]
            preds = self._in[PREREQ].get(cid, ())
            req_path = [p for p in preds if p in in_path and pos[p] < i]
            req_known = [p for p in preds if status[p] is Status.KNOWN]
            unlocks = [d for d in self._out[PREREQ].get(cid, ()) if d in in_path]
            steps.append(PathStep(
                concept_id=cid, name=n.name, domain=n.domain, difficulty=n.difficulty,
                definition=n.definition, action=action, status=st.value, index=i + 1, stage=0,
                reason=self._reason(cid, st, cid in targets, unlocks, state, known_ids, opts, now),
                is_target=cid in targets, requires_in_path=req_path,
                requires_known=req_known, unlocks=unlocks))
        return steps

    def _reason(self, cid: str, st: Status, is_target: bool, unlocks: Sequence[str],
                state: LearnerState, known_ids: Sequence[str], opts: PlanOptions,
                now: datetime) -> str:
        needed = ""
        if unlocks:
            names = [self._nodes[u].name for u in unlocks[:3]]
            needed = "needed for " + ", ".join(names) + ("..." if len(unlocks) > 3 else "")
        if st is Status.CLAIMED:
            base = "You reported knowing this; a short check confirms it before we build on it"
        elif st is Status.STALE:
            base = f"Last verified over {opts.stale_after_days} days ago; quick refresh check"
        elif st is Status.IMPLIED:
            by = next((k for k in sorted(known_ids) if cid in self._anc[k]), None)
            base = ("Implied by your verified knowledge of "
                    f"{self._nodes[by].name}; a quick check confirms it" if by
                    else "Implied by your verified knowledge; a quick check confirms it")
        elif st is Status.PARTIAL:
            base = "You have partial understanding; strengthen it"
        elif is_target:
            return "Your learning goal."
        else:
            return (needed[0].upper() + needed[1:] + ".") if needed else "Required prerequisite."
        if is_target:
            return base + " (this is your goal)."
        return base + (f"; {needed}." if needed else ".")

    @staticmethod
    def _make_stages(steps: Sequence[PathStep], size: int) -> List[Stage]:
        stages: List[Stage] = []
        for k in range(0, len(steps), size):
            chunk = steps[k:k + size]
            if len(chunk) == 1:
                title = f"Stage {len(stages) + 1}: {chunk[0].name}"
            else:
                title = f"Stage {len(stages) + 1}: {chunk[0].name} \u2192 {chunk[-1].name}"
            stages.append(Stage(len(stages) + 1, title, [s.concept_id for s in chunk]))
        return stages

    def _enrichment(self, targets: Sequence[str], path_ids: Set[str],
                    status: Mapping[str, Status], opts: PlanOptions) -> List[EnrichmentItem]:
        items: List[EnrichmentItem] = []
        seen: Set[str] = set(path_ids) | set(targets)

        def add(cid: str, role: str, relation: str, reason: str) -> None:
            if cid in seen or len(items) >= opts.max_enrichment:
                return
            seen.add(cid)
            items.append(EnrichmentItem(cid, self._nodes[cid].name, role, relation, reason))

        key = lambda c: (self._nodes[c].difficulty, c)
        for t in targets:   # 1) known direct prerequisites: the learner's bridge anchors
            for p in sorted(self._in[PREREQ].get(t, ()), key=key):
                if status[p] is Status.KNOWN:
                    add(p, "anchor_refresh", PREREQ,
                        f"You already know this; use it as the bridge into {self._nodes[t].name}.")
        for t in targets:   # 2) where the target sits in the bigger picture
            for rel, text in ((EXTENDS, "{t} builds on {o}"), (PART_OF, "{t} is a component of {o}"),
                              (USED_IN, "{t} is used inside {o}")):
                for o in sorted(self._out[rel].get(t, ()), key=key):
                    add(o, "context", rel, text.format(t=self._nodes[t].name, o=self._nodes[o].name) + ".")
        for t in targets:   # 3) comparison lessons (ALTERNATIVE_TO is symmetric: check both directions)
            alts = set(self._out[ALTERNATIVE_TO].get(t, ())) | set(self._in[ALTERNATIVE_TO].get(t, ()))
            for o in sorted(alts, key=key):
                add(o, "comparison", ALTERNATIVE_TO,
                    f"Compare {self._nodes[t].name} with {self._nodes[o].name}.")
        return items

    def _next_topics(self, targets: Sequence[str], path_ids: Set[str],
                     status: Mapping[str, Status], opts: PlanOptions) -> List[str]:
        """Dependents of the targets that are within reach once this plan is done:
        fully unlocked ones first, then those missing exactly one other prerequisite."""
        satisfied = set(path_ids) | set(targets) | {c for c, s in status.items()
                                                    if s in (Status.KNOWN, Status.IMPLIED)}
        cands: Dict[str, int] = {}
        for t in targets:
            for d in self._out[PREREQ].get(t, ()):
                if d in targets or status[d] is Status.KNOWN:
                    continue
                missing = sum(1 for p in self._in[PREREQ].get(d, ()) if p not in satisfied)
                if missing <= 1:
                    cands[d] = missing
        ordered = sorted(cands, key=lambda c: (cands[c], self._nodes[c].difficulty, c))
        return ordered[:opts.max_next_topics]

    # ---- LLM context --------------------------------------------------------------
    def build_llm_context(self, concept_id: str,
                          learner: Union[None, LearnerState, Mapping[str, Any]] = None,
                          plan: Optional[LearningPlan] = None,
                          options: Optional[PlanOptions] = None, *,
                          token_budget: int = 1200, lookahead: int = 3,
                          max_anchors: int = 5, max_hooks: int = 6) -> LLMContext:
        """
        Small context window for ONE concept. Works with or without a plan:
          - with plan: includes goal, progress, upcoming steps
          - without:  follow-up questions inside a lesson (no re-planning needed)
        Trimmed in priority order until it fits `token_budget` (estimated).
        """
        if token_budget < 100:
            raise ValueError("token_budget must be >= 100")
        opts = options or PlanOptions()
        now = self._now(opts)
        cid, _ = self._require(concept_id)
        state, _ = self.sanitize_learner(learner)
        targets = plan.targets if plan else [cid]
        status, _ = self._statuses(state, opts, targets, now)
        node = self._nodes[cid]

        step = plan.step(cid) if plan else None
        st = status[cid]
        action = step.action if step else ("learn" if st is Status.KNOWN else _ACTION.get(st, "learn"))
        if st is Status.KNOWN and not step:
            action = "deepen"
        current = {"id": cid, "name": node.name, "definition": node.definition,
                   "difficulty": node.difficulty, "action": action,
                   "reason": step.reason if step else ""}

        # anchors: nearest verified-known concepts (prerequisite distance first, then hooks)
        anchors_all: List[Dict[str, Any]] = []
        seen: Set[str] = {cid}
        frontier = [cid]
        for dist in (1, 2, 3):
            nxt: List[str] = []
            for f in frontier:
                for p in sorted(self._in[PREREQ].get(f, ())):
                    if p in seen:
                        continue
                    seen.add(p)
                    if status[p] is Status.KNOWN:
                        lvl = state.get(p)
                        anchors_all.append({
                            "id": p, "name": self._nodes[p].name,
                            "level": (lvl.level.name.lower() if lvl else "known"),
                            "link": "direct prerequisite" if dist == 1 else f"prerequisite {dist} steps back",
                            "_k": (dist, -(lvl.level if lvl else 0), p)})
                    else:
                        nxt.append(p)     # keep searching below non-known nodes only
            frontier = nxt
            if not frontier:
                break
        hooks_raw = self.related(cid)
        for h in hooks_raw:
            if status[h["id"]] is Status.KNOWN and h["id"] not in seen:
                seen.add(h["id"])
                lvl = state.get(h["id"])
                anchors_all.append({
                    "id": h["id"], "name": self._nodes[h["id"]].name,
                    "level": (lvl.level.name.lower() if lvl else "known"),
                    "link": h["relation"].replace("_", " "),
                    "_k": (4, -(lvl.level if lvl else 0), h["id"])})
        anchors_all.sort(key=lambda a: a["_k"])
        cold_start = not anchors_all

        missing = [{"id": p, "name": self._nodes[p].name, "status": status[p].value}
                   for p in sorted(self._in[PREREQ].get(cid, ()),
                                   key=lambda c: (self._nodes[c].difficulty, c))
                   if status[p] not in (Status.KNOWN, Status.IMPLIED)]

        scope = set(self._anc[cid]) | {h["id"] for h in hooks_raw}
        claims = [{"id": c, "name": self._nodes[c].name}
                  for c in sorted(scope) if status[c] in (Status.CLAIMED, Status.STALE)][:5]

        role_rank = {"builds_on": 0, "uses": 1, "part_of": 2, "used_in": 3,
                     "specialized_by": 4, "has_part": 5, "alternative": 6}
        hooks_all = sorted(hooks_raw, key=lambda h: (
            status[h["id"]] is not Status.KNOWN, role_rank[h["relation"]],
            self._nodes[h["id"]].difficulty, h["id"]))

        upcoming_all: List[Dict[str, str]] = []
        if plan and step:
            for s in plan.steps[step.index:step.index + lookahead]:
                upcoming_all.append({"id": s.concept_id, "name": s.name, "reason": s.reason})
        else:
            for d in sorted(self._out[PREREQ].get(cid, ()),
                            key=lambda c: (self._nodes[c].difficulty, c))[:lookahead]:
                upcoming_all.append({"id": d, "name": self._nodes[d].name, "reason": ""})

        tnode = self._nodes[targets[0]] if plan else None
        target_payload = ({"id": tnode.id, "name": tnode.name}
                          if tnode and len(targets) == 1 else
                          ({"id": ", ".join(targets), "name": ", ".join(self._nodes[t].name for t in targets)}
                           if plan else None))
        progress = {"step": step.index, "of": len(plan.steps)} if plan and step else None

        guardrails = [
            "Use ONLY the concept ids listed in allowed_concept_ids; never invent concepts or prerequisite relations.",
            "Treat unverified claims as unknown until assessed.",
            "Connect new ideas to the learner's verified anchors and say where each analogy stops applying.",
        ]
        if cold_start:
            guardrails.append("No verified anchors: start from everyday intuition, not technical prerequisites.")
        if action == "verify":
            guardrails.append("Open with a short diagnostic question, not a lesson.")
        elif action == "reinforce":
            guardrails.append("Give a brief recap of what is shaky, then deepen.")
        elif action == "deepen":
            guardrails.append("Learner already knows this concept; go deeper (math, implementation, edge cases).")

        # trim until it fits the budget
        levels = [
            dict(defs=True, a=max_anchors, h=max_hooks, u=lookahead),
            dict(defs=False, a=max_anchors, h=max_hooks, u=lookahead),
            dict(defs=False, a=min(3, max_anchors), h=min(3, max_hooks), u=min(2, lookahead)),
            dict(defs=False, a=min(2, max_anchors), h=0, u=min(1, lookahead)),
            dict(defs=False, a=min(2, max_anchors), h=0, u=0),
        ]
        ctx: Optional[LLMContext] = None
        for li, lv in enumerate(levels):
            anchors = [{k: v for k, v in a.items() if k != "_k"} for a in anchors_all[:lv["a"]]]
            hooks = []
            for h in hooks_all[:lv["h"]]:
                item = {"id": h["id"], "name": self._nodes[h["id"]].name, "relation": h["relation"],
                        "learner_knows": status[h["id"]] is Status.KNOWN}
                if lv["defs"]:
                    item["definition"] = self._nodes[h["id"]].definition
                hooks.append(item)
            upcoming = [dict(u) if lv["defs"] or li < 3 else {k: v for k, v in u.items() if k != "reason"}
                        for u in upcoming_all[:lv["u"]]]
            allowed = sorted({cid, *(a["id"] for a in anchors), *(m["id"] for m in missing),
                              *(c["id"] for c in claims), *(h["id"] for h in hooks),
                              *(u["id"] for u in upcoming), *targets})
            ctx = LLMContext(
                task="teach_step" if plan else "concept_followup", target=target_payload,
                current=current if lv["defs"] or li < 3 else {**current, "reason": ""},
                progress=progress, cold_start=cold_start, anchors=anchors,
                missing_prerequisites=missing, unverified_claims=claims, hooks=hooks,
                upcoming=upcoming, guardrails=guardrails, allowed_concept_ids=allowed,
                truncated=li > 0, over_budget=False, estimated_tokens=0)
            ctx.estimated_tokens = _estimate_tokens(ctx.to_prompt())
            if ctx.estimated_tokens <= token_budget:
                break
        assert ctx is not None
        ctx.over_budget = ctx.estimated_tokens > token_budget
        return ctx

    def validate_concept_refs(self, ids: Iterable[str], allowed: Optional[Iterable[str]] = None
                              ) -> Tuple[List[str], List[str]]:
        """Check concept ids returned by the LLM. Returns (valid, invalid); use `allowed`
        (LLMContext.allowed_concept_ids) to also reject real-but-out-of-scope ids."""
        allow = set(allowed) if allowed is not None else None
        valid: List[str] = []
        invalid: List[str] = []
        for i in ids:
            ok = isinstance(i, str) and i in self._nodes and (allow is None or i in allow)
            (valid if ok else invalid).append(i)
        return valid, invalid


# --------------------------------------------------------------------------- #
# Tiny CLI:  python graph_engine.py graph.json --target self_attention         #
#            --known tokens,embeddings [--verified]                            #
# --------------------------------------------------------------------------- #

def _main(argv: Optional[Sequence[str]] = None) -> int:
    import argparse
    ap = argparse.ArgumentParser(description="ConnectTheDots graph engine demo")
    ap.add_argument("graph")
    ap.add_argument("--target", help="concept id or name")
    ap.add_argument("--known", default="", help="comma-separated concepts the learner reports")
    ap.add_argument("--verified", action="store_true", help="treat --known as assessed, not self-reported")
    ap.add_argument("--llm", help="also print the LLM context for this concept")
    args = ap.parse_args(argv)
    try:
        engine = GraphEngine.from_json(args.graph, strict=False)
    except GraphError as exc:
        print(f"error: {exc}")
        return 2
    print(f"loaded {len(engine)} concepts, {engine.num_edges} edges: {engine.report.summary()}")
    for e in engine.report.errors:
        print("  ERROR  ", e)
    for w in engine.report.warnings[:10]:
        print("  warning", w)
    if not args.target:
        return 0 if engine.report.ok else 1
    ids = [engine.resolve(k).concept_id or k for k in args.known.split(",") if k.strip()]
    learner = LearnerState()
    for i in ids:
        learner = (learner.with_assessment(i, Mastery.UNDERSTOOD) if args.verified
                   else learner.with_self_report([i]))
    try:
        plan = engine.plan(args.target, learner)
    except UnknownConceptError as exc:
        print(f"error: {exc}")
        return 2
    print(f"\nstatus={plan.status} flags={plan.flags}")
    for s in plan.steps:
        print(f"  {s.index:>2}. [{s.action:<9}] {s.name}  - {s.reason}")
    if plan.enrichment:
        print("optional:", ", ".join(f"{e.name} ({e.role})" for e in plan.enrichment))
    if plan.next_topics:
        print("next topics:", ", ".join(plan.next_topics))
    if args.llm:
        print("\n" + engine.build_llm_context(args.llm, learner, plan=plan).to_prompt())
    return 0


if __name__ == "__main__":
    raise SystemExit(_main())
