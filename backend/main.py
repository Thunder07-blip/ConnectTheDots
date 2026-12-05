"""FastAPI app. Run from the repo root:  uvicorn backend.main:app --reload --port 8000"""
from __future__ import annotations

import json
import logging
from contextlib import asynccontextmanager
from typing import Any, Dict, Literal, Optional

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware
from pydantic import BaseModel, Field

from . import config as _config  # noqa: F401  (puts graph_engine on sys.path first)
from graph_engine import GraphEngine

from .config import Settings
from .jobs import Jobs
from .llm import FakeLLM, GeminiLLM, LLMError
from .orchestrator import NotFound, Orchestrator
from .retriever import Retriever
import os

from .store import Store, make_store

logging.basicConfig(level=logging.INFO, format="%(levelname)s %(name)s: %(message)s")
log = logging.getLogger("ctd")


def build_orchestrator(settings: Optional[Settings] = None, llm=None, store: Optional[Store] = None) -> Orchestrator:
    s = settings or Settings()
    engine = GraphEngine.from_json(s.graph_json)
    personas = json.loads(s.personas_json.read_text())
    if llm is None:
        llm = GeminiLLM(s) if s.use_gemini and s.gemini_api_key else FakeLLM()
    if llm.name == "gemini":
        log.info("LLM: Gemini (strong=%s, fast=%s, fallbacks=%s)", s.strong_model, s.fast_model, ",".join(s.fallback_models))
    else:
        log.info("LLM: offline generator (set GEMINI_API_KEY in .env to use Gemini)")
    jobs = Jobs(llm, engine, personas, Retriever(engine))
    return Orchestrator(engine, jobs, store or make_store(s.db_path, os.getenv("DATABASE_URL", "")), personas,
                        prefetch=s.prefetch and llm.name == "gemini", max_diagnostic=s.max_diagnostic)


LID = Field(min_length=1, max_length=80, pattern=r"^[A-Za-z0-9_\-]+$")


class Profile(BaseModel):
    field_of_study: Optional[str] = Field(default=None, max_length=80)
    preferred_depth: Optional[Literal["intuition", "concept", "architecture", "mathematics", "implementation", "research"]] = None
    math_level: Optional[Literal["beginner", "intermediate", "advanced"]] = None
    programming_level: Optional[Literal["beginner", "intermediate", "advanced"]] = None
    learning_preference: Optional[Literal["visual", "reading", "hands_on"]] = None


class StartReq(BaseModel):
    learner_id: str = LID
    background: str = Field(default="", max_length=2000)
    goal: str = Field(default="transformer_architecture", max_length=120)
    persona: Optional[str] = None
    profile: Profile = Profile()


class DiagReq(BaseModel):
    learner_id: str = LID
    question_id: str
    choice: int = Field(ge=0, le=10)


class LessonReq(BaseModel):
    learner_id: str = LID
    concept_id: Optional[str] = Field(default=None, max_length=120)
    depth: Optional[str] = None
    persona: Optional[str] = None


class CheckReq(BaseModel):
    learner_id: str = LID
    lesson_key: str
    check_id: str
    choice: int = Field(ge=0, le=10)


class FollowReq(BaseModel):
    learner_id: str = LID
    concept_id: Optional[str] = Field(default=None, max_length=120)
    question: str = Field(min_length=1, max_length=1000)


class ExplainReq(BaseModel):
    learner_id: str = LID
    concept_id: Optional[str] = Field(default=None, max_length=120)
    mode: Literal["simpler", "analogy", "math", "code", "deeper"] = "simpler"


class TeachBackReq(BaseModel):
    learner_id: str = LID
    concept_id: str
    answer: str = Field(min_length=1, max_length=2000)


class PersonaReq(BaseModel):
    learner_id: str = LID
    persona: str


class DepthReq(BaseModel):
    learner_id: str = LID
    depth: str


class LearnerReq(BaseModel):
    learner_id: str = LID


def create_app(orch: Optional[Orchestrator] = None) -> FastAPI:
    settings = Settings()
    holder: Dict[str, Any] = {"o": orch}

    def o() -> Orchestrator:
        if holder["o"] is None:
            holder["o"] = build_orchestrator(settings)
        return holder["o"]

    @asynccontextmanager
    async def lifespan(_app):
        o()  # load graph, corpus and store before the first request
        yield
        if holder["o"] is not None:
            holder["o"].close()

    app = FastAPI(title="ConnectTheDots orchestrator", version="1.0.0", lifespan=lifespan)
    app.add_middleware(CORSMiddleware, allow_origins=list(settings.cors_origins), allow_methods=["*"], allow_headers=["*"])
    app.add_middleware(GZipMiddleware, minimum_size=1024)
    def run(fn, *a, **k):
        try:
            return fn(*a, **k)
        except NotFound as e:
            raise HTTPException(404, str(e))
        except LLMError as e:
            log.warning("LLM unavailable: %s", e)
            raise HTTPException(503, "The tutor model is unavailable right now. Please try again in a moment.")

    @app.get("/health")
    def health():
        orc = o()
        info = {"ok": True, "llm": orc.jobs.provider, "concepts": len(orc.engine), "edges": orc.engine.num_edges,
                "chunks": len(orc.jobs.retriever.chunks) if orc.jobs.retriever else 0}
        if orc.jobs.provider == "gemini":
            s = orc.jobs.llm.s
            info["models"] = {"strong": s.strong_model, "fast": s.fast_model}
        return info

    @app.get("/api/health")
    def api_health():
        return health()

    @app.get("/api/concepts")
    def concepts():
        return o().concepts()

    @app.get("/api/personas")
    def personas():
        return o().persona_list()

    @app.get("/api/resolve")
    def resolve(q: str):
        r = o().engine.resolve(q[:120])
        return {"status": r.status, "concept_id": r.concept_id,
                "candidates": [{"id": c, "name": o().engine.node(c).name, "score": round(sc, 3)} for c, sc in r.candidates]}

    @app.post("/api/start")
    def start(r: StartReq):
        return run(o().start, r.learner_id, r.background, r.goal, r.persona, r.profile.model_dump(exclude_none=True))

    @app.post("/api/diagnostic/answer")
    def diag(r: DiagReq):
        return run(o().answer_diagnostic, r.learner_id, r.question_id, r.choice)

    @app.get("/api/plan/{learner_id}")
    def plan(learner_id: str):
        return run(o().get_plan, learner_id)

    @app.post("/api/lesson")
    def lesson(r: LessonReq):
        return run(o().lesson, r.learner_id, r.concept_id, r.depth, r.persona)

    @app.post("/api/check")
    def check(r: CheckReq):
        return run(o().check, r.learner_id, r.lesson_key, r.check_id, r.choice)

    @app.post("/api/followup")
    def followup(r: FollowReq):
        return run(o().followup, r.learner_id, r.concept_id, r.question)

    @app.post("/api/explain")
    def explain(r: ExplainReq):
        return run(o().explain, r.learner_id, r.concept_id, r.mode)

    @app.get("/api/why/{learner_id}/{concept_id}")
    def why(learner_id: str, concept_id: str):
        return run(o().why, learner_id, concept_id)

    @app.post("/api/teachback")
    def teachback(r: TeachBackReq):
        return run(o().teach_back, r.learner_id, r.concept_id, r.answer)

    @app.post("/api/persona")
    def persona(r: PersonaReq):
        return run(o().switch_persona, r.learner_id, r.persona)

    @app.post("/api/depth")
    def depth(r: DepthReq):
        return run(o().set_depth, r.learner_id, r.depth)

    @app.get("/api/dashboard/{learner_id}")
    def dashboard(learner_id: str):
        return run(o().dashboard, learner_id)

    @app.post("/api/reset")
    def reset(r: LearnerReq):
        return run(o().reset, r.learner_id)

    return app


app = create_app()
