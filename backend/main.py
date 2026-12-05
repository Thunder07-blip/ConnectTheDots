"""FastAPI app. Run:  uvicorn backend.main:app --reload   (from the repo root)."""
from __future__ import annotations

import json
import logging
from functools import lru_cache
from typing import Optional

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from . import config as _config  # noqa: F401  (puts graph_engine on sys.path first)
from graph_engine import GraphEngine

from .config import Settings
from .jobs import Jobs
from .llm import FakeLLM, GeminiLLM
from .orchestrator import NotFound, Orchestrator
from .store import Store

logging.basicConfig(level=logging.INFO)


def build_orchestrator(settings: Optional[Settings] = None, llm=None, store: Optional[Store] = None) -> Orchestrator:
    s = settings or Settings()
    engine = GraphEngine.from_json(s.graph_json)
    personas = json.loads(s.personas_json.read_text())
    llm = llm or (GeminiLLM(s) if s.use_gemini else FakeLLM())
    return Orchestrator(engine, Jobs(llm, engine, personas), store or Store(s.db_path), personas)


class StartReq(BaseModel):
    learner_id: str
    background: str = Field(max_length=2000)
    goal: str = "transformer_architecture"
    persona: Optional[str] = None


class DiagReq(BaseModel):
    learner_id: str
    question_id: str
    choice: int


class LessonReq(BaseModel):
    learner_id: str
    concept_id: Optional[str] = None
    depth: Optional[str] = None
    persona: Optional[str] = None


class CheckReq(BaseModel):
    learner_id: str
    lesson_key: str
    check_id: str
    choice: int


class FollowReq(BaseModel):
    learner_id: str
    concept_id: str
    question: str = Field(max_length=1000)


class TeachBackReq(BaseModel):
    learner_id: str
    concept_id: str
    answer: str = Field(max_length=2000)


class PersonaReq(BaseModel):
    learner_id: str
    persona: str


def create_app(orch: Optional[Orchestrator] = None) -> FastAPI:
    app = FastAPI(title="ConnectTheDots orchestrator")
    app.add_middleware(CORSMiddleware, allow_origins=["http://localhost:3000"], allow_methods=["*"], allow_headers=["*"])
    holder = {"o": orch}

    def o() -> Orchestrator:
        if holder["o"] is None:
            holder["o"] = build_orchestrator()
        return holder["o"]

    def run(fn, *a, **k):
        try:
            return fn(*a, **k)
        except NotFound as e:
            raise HTTPException(404, str(e))

    @app.get("/health")
    def health():
        return {"ok": True, "llm": o().jobs.llm.name, "concepts": len(o().engine)}

    @app.get("/api/health")
    def api_health(): return health()

    @app.get("/api/resolve")
    def resolve(q: str):
        r = o().engine.resolve(q)
        return {"status": r.status, "concept_id": r.concept_id, "candidates": r.candidates}

    @app.post("/api/start")
    def start(r: StartReq): return run(o().start, r.learner_id, r.background, r.goal, r.persona)

    @app.post("/api/diagnostic/answer")
    def diag(r: DiagReq): return run(o().answer_diagnostic, r.learner_id, r.question_id, r.choice)

    @app.get("/api/plan/{learner_id}")
    def plan(learner_id: str): return run(o().get_plan, learner_id)

    @app.post("/api/lesson")
    def lesson(r: LessonReq): return run(o().lesson, r.learner_id, r.concept_id, r.depth, r.persona)

    @app.post("/api/check")
    def check(r: CheckReq): return run(o().check, r.learner_id, r.lesson_key, r.check_id, r.choice)

    @app.post("/api/followup")
    def followup(r: FollowReq): return run(o().followup, r.learner_id, r.concept_id, r.question)

    @app.get("/api/why/{learner_id}/{concept_id}")
    def why(learner_id: str, concept_id: str): return run(o().why, learner_id, concept_id)

    @app.post("/api/teachback")
    def teachback(r: TeachBackReq):
        from .llm import LLMError
        try:
            return run(o().teach_back, r.learner_id, r.concept_id, r.answer)
        except LLMError:
            raise HTTPException(503, "grader unavailable, try again")

    @app.post("/api/persona")
    def persona(r: PersonaReq): return run(o().switch_persona, r.learner_id, r.persona)

    return app


app = create_app()
