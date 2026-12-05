"""Pydantic mirror of app/lesson/schema.ts (text blocks) plus lesson-level guardrails."""
from __future__ import annotations

from typing import Annotated, Any, Dict, List, Literal, Optional, Tuple, Union

from pydantic import BaseModel, Field, TypeAdapter, ValidationError


class P(BaseModel):
    t: Literal["p"]
    text: str = Field(min_length=1, max_length=2500)


class Connect(BaseModel):
    t: Literal["connect"]
    known: List[str] = Field(min_length=1, max_length=6)
    target: str = Field(min_length=1)
    limit: str = Field(min_length=5)  # mandatory: where the analogy stops


class Math(BaseModel):
    t: Literal["math"]
    title: str
    lines: List[str] = Field(min_length=1, max_length=12)
    note: Optional[str] = None


class Code(BaseModel):
    t: Literal["code"]
    title: str
    code: str = Field(min_length=1, max_length=4000)


class Levels(BaseModel):
    t: Literal["levels"]
    active: int = Field(ge=0, le=5)


class Check(BaseModel):
    t: Literal["check"]
    id: str
    concept: str
    q: str
    options: List[str] = Field(min_length=2, max_length=6)
    correct: int
    right: str
    wrong: str


class PathBlock(BaseModel):
    t: Literal["path"]
    items: List[str]


class Profile(BaseModel):
    t: Literal["profile"]
    rows: List[Tuple[str, str]]


TextBlock = Annotated[Union[P, Connect, Math, Code, Levels, Check, PathBlock, Profile], Field(discriminator="t")]
_TEXT = TypeAdapter(TextBlock)
from .visuals import VISUAL_TYPES, clean_visuals  # noqa: E402


class LessonIssue(Exception):
    pass


def validate_blocks(blocks: List[Dict[str, Any]], engine, allowed_ids: List[str],
                    require_connect_and_check: bool = True) -> Tuple[List[Dict[str, Any]], List[str]]:
    """Return (clean_blocks, issues). Invalid text blocks are reported (the lesson is repaired once, then falls
    back); invalid visuals degrade to fallback cards; check blocks may only reference allowed concept ids."""
    clean: List[Dict[str, Any]] = []
    issues: List[str] = []
    if not isinstance(blocks, list):
        return [], ["blocks must be a list"]
    for i, b in enumerate(blocks):
        t = b.get("t") if isinstance(b, dict) else None
        if t in VISUAL_TYPES:
            clean.append(b)  # checked below by clean_visuals (mirror of app/lesson/validate.ts)
            continue
        try:
            m = _TEXT.validate_python(b)
        except ValidationError as exc:
            issues.append(f"block {i} ({t}): {exc.errors()[0]['msg']}")
            continue
        if isinstance(m, Check):
            ok, bad = engine.validate_concept_refs([m.concept], allowed_ids)
            if bad:
                issues.append(f"block {i}: check references disallowed concept {m.concept}")
                continue
            if not 0 <= m.correct < len(m.options):
                issues.append(f"block {i}: check.correct out of range")
                continue
        clean.append(m.model_dump())
    if require_connect_and_check:
        kinds = {b.get("t") for b in clean}
        for need in ("connect", "check"):
            if need not in kinds:
                issues.append(f"lesson missing required block: {need}")
    return clean, issues


class Claim(BaseModel):
    phrase: str
    level_claimed: str = "understood"


class Extraction(BaseModel):
    claims: List[Claim]


class Grade(BaseModel):
    level: Literal["not_introduced", "emerging", "understood", "demonstrated"]
    confidence: float = Field(ge=0, le=1)
    strengths: List[str] = []
    misconceptions: List[str] = []
    feedback: str = ""
    next_action: str = "advance"


class DiagQuestion(BaseModel):
    concept_id: str
    q: str = Field(min_length=5, max_length=400)
    options: List[str] = Field(min_length=3, max_length=4)
    correct: int
    why: str = ""


class Diagnostic(BaseModel):
    questions: List[DiagQuestion] = []
