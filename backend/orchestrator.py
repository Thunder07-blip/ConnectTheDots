"""Deterministic orchestrator: a learner action selects a fixed pipeline (P0-P6). The LLM never chooses the
next step; it only fills content for jobs J1-J8. Every public method returns a `trace` of what ran."""
from __future__ import annotations

import hashlib
import json
import logging
import random
import re
import threading
from concurrent.futures import Future, ThreadPoolExecutor
from datetime import datetime, timezone
from typing import Any, Callable, Dict, List, Optional

from . import config as _config  # noqa: F401  (puts graph_engine on sys.path)
from graph_engine import GraphEngine, LearnerState, Mastery

from . import trace
from .jobs import Jobs, shuffled_check
from .knowledge import QUESTIONS
from .store import Store

log = logging.getLogger("ctd.orchestrator")

DEFAULT_GOAL = "transformer_architecture"
LESSON_VERSION = 4  # bump to invalidate cached lessons when the lesson format changes
DEPTHS = ["intuition", "concept", "architecture", "mathematics", "implementation", "research"]
LEVELS_ORDER = ["beginner", "intermediate", "advanced"]
GOALS = ["transformer_architecture", "self_attention", "backpropagation", "cnn", "llm", "rag", "diffusion_models",
         "gan", "lstm", "vision_transformer", "reinforcement_learning", "lora", "bert", "gpt"]


class NotFound(Exception):
    pass


def _now() -> str:
    return datetime.now(timezone.utc).isoformat()


def traced(fn: Callable) -> Callable:
    """Start a fresh trace for the call and attach it to the response."""
    def wrapper(self, *a, **k):
        token = trace.begin_if_idle()
        try:
            out = fn(self, *a, **k)
            if token is not None and isinstance(out, dict):
                out["trace"] = trace.steps()
            return out
        finally:
            trace.end(token)
    wrapper.__name__ = fn.__name__
    wrapper.__doc__ = fn.__doc__
    return wrapper


class Orchestrator:
    def __init__(self, engine: GraphEngine, jobs: Jobs, store: Store, personas: Dict[str, Any],
                 prefetch: bool = False, max_diagnostic: int = 5):
        self.engine, self.jobs, self.store, self.personas = engine, jobs, store, personas
        self.prefetch_enabled, self.max_diagnostic = prefetch, max_diagnostic
        self._pool = ThreadPoolExecutor(max_workers=2, thread_name_prefix="ctd-prefetch")
        self._inflight: Dict[str, Future] = {}
        self._lock = threading.Lock()
        self._learner_locks: Dict[str, threading.Lock] = {}

    # ---------------------------------------------------------------- helpers
    def _llock(self, lid: str) -> threading.Lock:
        with self._lock:
            return self._learner_locks.setdefault(lid, threading.Lock())

    def _session(self, lid: str) -> Dict[str, Any]:
        s = self.store.load_learner(lid)
        if s is None:
            raise NotFound(f"unknown learner {lid}")
        s.setdefault("completed", [])
        s.setdefault("pending", {})
        s.setdefault("misses", 0)
        s.setdefault("depth", "intuition")
        return s

    @staticmethod
    def _state(s) -> LearnerState:
        return LearnerState.from_dict(s["state"])

    def _plan(self, s):
        with trace.step("graph", "engine.plan", goal=s["goal"]) as st:
            plan = self.engine.plan(s["goal"], self._state(s))
            st["steps"] = len(plan.steps)
            return plan

    def _name(self, cid: str) -> str:
        return self.engine.node(cid).name if cid in self.engine else cid

    def _resolve(self, concept: str) -> str:
        try:
            cid, _ = self.engine._require(concept)
            return cid
        except Exception:
            raise NotFound(f"unknown concept {concept}")

    def _definition_question(self, cid: str) -> Dict[str, Any]:
        """Last-resort question: the right definition among distractors from the same domain."""
        n = self.engine.node(cid)
        rng = random.Random(cid)
        order_all = self.engine.topological_order()
        others = [x for x in order_all if x != cid and self.engine.node(x).domain == n.domain] or \
                 [x for x in order_all if x != cid]
        opts = [n.definition] + [self.engine.node(x).definition for x in rng.sample(others, 2)]
        return {"q": f"Which statement describes {n.name}?", "options": opts, "correct": 0,
                "why": f"{n.name}: {n.definition}"}

    def _question(self, cid: str, generated: Optional[Dict[str, Dict[str, Any]]] = None) -> Dict[str, Any]:
        base = QUESTIONS.get(cid) or (generated or {}).get(cid) or self._definition_question(cid)
        q = shuffled_check(cid, {"q": base["q"], "options": list(base["options"]), "correct": base["correct"],
                                 "why": base.get("why", "")})
        return {"id": f"dx-{cid}", "concept_id": cid, "concept_name": self._name(cid), **q,
                "source": "bank" if cid in QUESTIONS else "generated" if generated and cid in generated else "definition"}

    @staticmethod
    def _public_q(q):
        return {k: v for k, v in q.items() if k not in ("correct", "why")}

    def route_persona(self, profile: Dict[str, Any]) -> str:
        """personas.json routing rules, evaluated deterministically."""
        lvl = lambda v: LEVELS_ORDER.index(v) if v in LEVELS_ORDER else 0  # noqa: E731
        depth = profile.get("preferred_depth", "")
        if depth == "implementation" and lvl(profile.get("programming_level")) >= 1:
            return "karthik_reddy"
        if depth == "mathematics" and lvl(profile.get("math_level")) >= 1:
            return "vikram_rao"
        if profile.get("learning_preference") == "visual" or profile.get("math_level") == "beginner":
            return "ananya_iyer"
        return self.personas.get("default_persona", "rahul_verma")

    def _persona_view(self, pid: str) -> Dict[str, Any]:
        p = self.jobs.persona(pid)
        return {"id": p["id"], "name": p["name"], "tagline": p["tagline"], "style": p["style"]}

    # ------------------------------------------------------------------- catalogue
    def concepts(self) -> Dict[str, Any]:
        items = [{"id": c, "name": n.name, "domain": n.domain, "difficulty": n.difficulty}
                 for c in self.engine.topological_order() for n in [self.engine.node(c)]]
        return {"concepts": items, "goals": [{"id": g, "name": self._name(g), "domain": self.engine.node(g).domain,
                                              "difficulty": self.engine.node(g).difficulty}
                                             for g in GOALS if g in self.engine]}

    def persona_list(self) -> Dict[str, Any]:
        return {"default": self.personas.get("default_persona"),
                "personas": [{k: p[k] for k in ("id", "name", "role", "tagline", "style", "best_for", "emphasis")}
                             for p in self.personas["personas"]]}

    # ------------------------------------------------------------------- P0 + P1
    @traced
    def start(self, learner_id: str, background: str, goal: str = DEFAULT_GOAL, persona: Optional[str] = None,
              profile: Optional[Dict[str, Any]] = None) -> Dict[str, Any]:
        profile = profile or {}
        with trace.step("graph", "engine.resolve(goal)"):
            goal_res = self.engine.resolve(goal or DEFAULT_GOAL)
        if (not goal_res.concept_id or goal_res.status not in ("exact", "fuzzy")) and goal:
            # Free-text topic outside the catalogue: anchor it on the closest concept in the graph.
            hits = self.jobs.retriever.search(goal, k=3) if getattr(self.jobs, "retriever", None) else []
            cid = next((c.concept_id for c, _ in hits if self.engine.resolve(c.concept_id).concept_id), None) \
                or (goal_res.candidates[0][0] if goal_res.candidates else None)
            if cid:
                goal_res = self.engine.resolve(cid)
        if not goal_res.concept_id or goal_res.status not in ("exact", "fuzzy"):
            return {"status": "goal_unresolved",
                    "candidates": [{"id": c, "name": self._name(c)} for c, _ in goal_res.candidates[:5]]}
        phrases = self.jobs.extract_claims(background) if background.strip() else []
        resolved, unresolved = [], []
        with trace.step("graph", "engine.resolve_many(claims)", phrases=len(phrases)):
            for ph, r in zip(phrases, self.engine.resolve_many(phrases)):
                if r.status in ("exact", "fuzzy") and r.concept_id:
                    if r.concept_id not in resolved:
                        resolved.append(r.concept_id)
                else:
                    unresolved.append({"phrase": ph, "status": r.status,
                                       "candidates": [{"id": c, "name": self._name(c)} for c, _ in r.candidates[:3]]})
        learner = LearnerState.from_self_report(resolved)
        pid = persona if persona in {p["id"] for p in self.personas["personas"]} else self.route_persona(profile)
        depth = profile.get("preferred_depth") if profile.get("preferred_depth") in DEPTHS else "intuition"
        s = {"state": learner.to_dict(), "goal": goal_res.concept_id, "persona": pid, "depth": depth,
             "completed": [], "pending": {}, "misses": 0, "profile": profile, "background": background[:2000],
             "claims": resolved, "created_at": _now()}
        plan = self.engine.plan(s["goal"], learner)
        verify = [st.concept_id for st in plan.steps if st.action == "verify"][: self.max_diagnostic]
        gaps = [{"id": c, "name": self._name(c), "definition": self.engine.node(c).definition}
                for c in verify if c not in QUESTIONS]
        generated = self.jobs.make_diagnostic(gaps) if gaps else {}
        with trace.step("tool", "question_bank", bank=len(verify) - len(gaps), generated=len(generated)):
            for cid in verify:
                q = self._question(cid, generated)
                s["pending"][q["id"]] = q
        with trace.step("store", "store.save_learner"):
            self.store.save_learner(learner_id, s)
        if not s["pending"]:
            self._prefetch_next(learner_id)
        return {"status": "ok", "goal": {"id": s["goal"], "name": self._name(s["goal"])},
                "claims_resolved": resolved, "claims": [{"id": c, "name": self._name(c)} for c in resolved],
                "needs_clarification": unresolved, "diagnostic": [self._public_q(q) for q in s["pending"].values()],
                "persona": self._persona_view(pid), "depth": depth, "plan": plan.to_frontend()}

    @traced
    def answer_diagnostic(self, learner_id: str, question_id: str, choice: int) -> Dict[str, Any]:
        with self._llock(learner_id):
            s = self._session(learner_id)
            q = s["pending"].pop(question_id, None)
            if q is None:
                raise NotFound(f"no pending question {question_id}")
            ok = choice == q["correct"]
            with trace.step("graph", "LearnerState.with_assessment", concept=q["concept_id"]):
                state = self._state(s).with_assessment(q["concept_id"], Mastery.UNDERSTOOD if ok else Mastery.EMERGING,
                                                        0.7 if ok else 0.4)
            s["state"] = state.to_dict()
            self.store.add_evidence(learner_id, q["concept_id"], "diagnostic",
                                    {"question": q["q"], "choice": choice, "correct": ok})
            self.store.save_learner(learner_id, s)
        plan = self._plan(s)
        if not s["pending"]:
            self._prefetch_next(learner_id)
        return {"correct": ok, "correct_index": q["correct"], "feedback": q.get("why", ""),
                "concept_level": "understood" if ok else "emerging",
                "remaining": len(s["pending"]), "plan": plan.to_frontend()}

    # ------------------------------------------------------------------- P6 resume
    @traced
    def get_plan(self, learner_id: str) -> Dict[str, Any]:
        s = self._session(learner_id)
        plan = self._plan(s)
        nxt = plan.next_step(s["completed"])
        return {"plan": plan.to_frontend(), "next_concept": nxt.concept_id if nxt else None,
                "next_name": nxt.name if nxt else None, "current": s.get("current"),
                "completed": s["completed"], "persona": self._persona_view(s["persona"]), "depth": s["depth"],
                "goal": {"id": s["goal"], "name": self._name(s["goal"])}, "learner": s["state"],
                "pending": [self._public_q(q) for q in s["pending"].values()], "profile": s.get("profile", {}),
                "llm": self.jobs.provider}

    # ------------------------------------------------------------------- P2 teach
    def _lesson_key(self, cid: str, depth: str, persona: str, anchors: List[str]) -> str:
        raw = json.dumps([cid, depth, persona, sorted(anchors), self.jobs.provider, LESSON_VERSION])
        return hashlib.sha256(raw.encode()).hexdigest()[:32]

    @staticmethod
    def _reusable(lesson: Optional[Dict[str, Any]]) -> bool:
        return bool(lesson) and not lesson.get("degraded") and not lesson.get("notice")

    def _check_hint(self, cid: str) -> Dict[str, Any]:
        base = QUESTIONS.get(cid) or self._definition_question(cid)
        return shuffled_check(cid, {"q": base["q"], "options": list(base["options"]), "correct": base["correct"],
                                    "why": base.get("why", "")})

    def _produce(self, key: str, make: Callable[[], Dict[str, Any]]) -> Dict[str, Any]:
        """Cache → join an in-flight generation (e.g. a prefetch) → generate. Never two calls for one key."""
        with self._lock:
            cached = self.store.get_lesson(key)
            if self._reusable(cached):
                trace.add("cache", "lesson cache hit")
                return cached
            fut = self._inflight.get(key)
            owner = fut is None
            if owner:
                fut = Future()
                self._inflight[key] = fut
        if not owner:
            with trace.step("cache", "joined in-flight prefetch"):
                return fut.result(timeout=240)
        try:
            lesson = make()
            self.store.put_lesson(key, lesson)  # stored even when degraded so its checks can be graded
            fut.set_result(lesson)
            return lesson
        except Exception as exc:
            fut.set_exception(exc)
            raise
        finally:
            with self._lock:
                self._inflight.pop(key, None)

    def _lesson_job(self, cid: str, state: LearnerState, goal: str, persona: str, depth: str):
        plan = self.engine.plan(goal, state)
        with trace.step("graph", "engine.build_llm_context", concept=cid) as st:
            ctx = self.engine.build_llm_context(cid, state, plan)
            st["anchors"] = len(ctx.anchors)
            st["tokens"] = ctx.estimated_tokens
        key = self._lesson_key(cid, depth, persona, [a["id"] for a in ctx.anchors])
        return key, ctx

    @traced
    def lesson(self, learner_id: str, concept_id: Optional[str] = None, depth: Optional[str] = None,
               persona: Optional[str] = None) -> Dict[str, Any]:
        s = self._session(learner_id)
        plan = self._plan(s)
        if concept_id is None:
            nxt = plan.next_step(s["completed"])
            if nxt is None:
                return {"status": "path_complete", "goal": {"id": s["goal"], "name": self._name(s["goal"])}}
            concept_id = nxt.concept_id
        cid = self._resolve(concept_id)
        persona, depth = persona or s["persona"], depth or s["depth"]
        state = self._state(s)
        key, ctx = self._lesson_job(cid, state, s["goal"], persona, depth)
        lesson = self._produce(key, lambda: self.jobs.write_lesson(ctx, persona, depth, self._check_hint(cid)))
        with self._llock(learner_id):
            s2 = self._session(learner_id)
            s2["current"], s2["lesson_key"] = cid, key
            self.store.save_learner(learner_id, s2)
        step = plan.step(cid)
        return {"status": "ok", "lesson": self._public_lesson(lesson), "lesson_key": key,
                "concept": {"id": cid, "name": self._name(cid), "definition": self.engine.node(cid).definition,
                            "difficulty": self.engine.node(cid).difficulty, "reason": step.reason if step else "",
                            "index": step.index if step else None, "of": len(plan.steps)},
                "persona": self._persona_view(persona), "depth": depth}

    def _prefetch_next(self, learner_id: str) -> None:
        """Generate the learner's next lesson in the background so it opens instantly."""
        if not self.prefetch_enabled:
            return
        try:
            s = self._session(learner_id)
            state = self._state(s)
            plan = self.engine.plan(s["goal"], state)
            nxt = plan.next_step(s["completed"])
            if nxt is None:
                return
            cid, persona, depth = nxt.concept_id, s["persona"], s["depth"]
            key, ctx = self._lesson_job(cid, state, s["goal"], persona, depth)
            if self._reusable(self.store.get_lesson(key)) or key in self._inflight:
                return
            self._pool.submit(self._safe_produce, key,
                              lambda: self.jobs.write_lesson(ctx, persona, depth, self._check_hint(cid)))
        except Exception as exc:  # prefetch is an optimisation; never break the request
            log.warning("prefetch skipped: %s", exc)

    def _safe_produce(self, key, make):
        try:
            self._produce(key, make)
        except Exception as exc:
            log.warning("prefetch failed: %s", exc)

    @staticmethod
    def _public_lesson(lesson):
        """The client grades via /check, so answers never leave the server."""
        blocks = [({k: v for k, v in b.items() if k != "correct"} if b.get("t") == "check" else b)
                  for b in lesson["blocks"]]
        return {**{k: v for k, v in lesson.items() if k not in ("issues",)}, "blocks": blocks}

    # ------------------------------------------------------------------- P3 check / teach-back
    @traced
    def check(self, learner_id: str, lesson_key: str, check_id: str, choice: int) -> Dict[str, Any]:
        lesson = self.store.get_lesson(lesson_key)
        blk = next((b for b in (lesson or {}).get("blocks", []) if b.get("t") == "check" and b.get("id") == check_id), None)
        if blk is None:
            raise NotFound("check not found")
        ok = choice == blk["correct"]
        cid = blk["concept"]
        with self._llock(learner_id):
            s = self._session(learner_id)
            st = self._state(s)
            cur = st.get(cid)
            level = Mastery.UNDERSTOOD if ok else Mastery.EMERGING
            if ok and cur and cur.verified and cur.level >= Mastery.UNDERSTOOD:
                level = max(cur.level, Mastery.UNDERSTOOD)
            with trace.step("graph", "LearnerState.with_assessment", concept=cid, level=level.name.lower()):
                s["state"] = st.with_assessment(cid, level, 0.8 if ok else 0.4).to_dict()
            s["misses"] = 0 if ok else s.get("misses", 0) + 1
            if ok and cid not in s["completed"]:
                s["completed"].append(cid)
            self.store.add_evidence(learner_id, cid, "check", {"question": blk["q"], "choice": choice, "correct": ok})
            self.store.save_learner(learner_id, s)
        plan = self._plan(s)
        nxt = plan.next_step(s["completed"])
        if ok:
            self._prefetch_next(learner_id)
        alternates = [self._persona_view(p["id"]) for p in self.personas["personas"] if p["id"] != s["persona"]]
        return {"correct": ok, "correct_index": blk["correct"], "feedback": blk["right"] if ok else blk["wrong"],
                "concept_level": level.name.lower(), "offer_persona_switch": s["misses"] >= 2,
                "alternate_personas": alternates if s["misses"] >= 2 else [],
                "next_concept": nxt.concept_id if nxt else None, "next_name": nxt.name if nxt else None,
                "plan": plan.to_frontend()}

    @traced
    def teach_back(self, learner_id: str, concept_id: str, answer: str) -> Dict[str, Any]:
        """Free-text answer graded by J3 against a rubric derived from the graph definition."""
        s = self._session(learner_id)
        cid = self._resolve(concept_id)
        n = self.engine.node(cid)
        stop = {"the", "a", "an", "of", "and", "to", "in", "is", "it", "by", "for", "on", "from", "that", "with", "as",
                "are", "each", "into", "what", "which", "their", "every", "other", "than", "this", "used", "uses"}
        kw = [w for w in dict.fromkeys(re.findall(r"[a-z]{4,}", (n.name + " " + n.definition).lower())) if w not in stop][:8]
        g = self.jobs.grade(f"Explain {n.name} in your own words.", answer, kw, n.definition)
        with self._llock(learner_id):
            s = self._session(learner_id)
            s["state"] = self._state(s).with_assessment(cid, g.level, g.confidence).to_dict()
            if g.level in ("understood", "demonstrated") and cid not in s["completed"]:
                s["completed"].append(cid)
            self.store.add_evidence(learner_id, cid, "teach_back", {"answer": answer[:500], **g.model_dump()})
            self.store.save_learner(learner_id, s)
        return {**g.model_dump(), "concept_id": cid, "plan": self._plan(s).to_frontend()}

    # ------------------------------------------------------------------- P4 follow-up
    @traced
    def followup(self, learner_id: str, concept_id: Optional[str], question: str) -> Dict[str, Any]:
        s = self._session(learner_id)
        why = re.match(r"(?i)\s*why\s+(?:is|do i need|are)\s+(.+?)\s+(?:in|on|part of)\s+my\s+path", question)
        if why:  # answered by the graph, not the LLM
            try:
                return {**self.why(learner_id, why.group(1)), "kind": "why"}
            except NotFound:
                pass
        cid = self._resolve(concept_id or s.get("current") or s["goal"])
        with trace.step("graph", "engine.build_llm_context (no plan)", concept=cid):
            ctx = self.engine.build_llm_context(cid, self._state(s))  # no plan: no replanning
        out = self.jobs.followup(ctx, question, s["persona"], self._name(cid))
        self.store.add_evidence(learner_id, cid, "question", {"question": question[:300]})
        return {**out, "concept_id": cid, "kind": "followup"}

    @traced
    def why(self, learner_id: str, concept: str) -> Dict[str, Any]:
        """'Why is X in my path?' is answered by the graph (step.reason + explain_why chain)."""
        s = self._session(learner_id)
        cid = self._resolve(concept)
        plan = self._plan(s)
        step = plan.step(cid)
        with trace.step("graph", "engine.explain_why", concept=cid):
            chain = self.engine.explain_why(cid, s["goal"]) or []
        names = [self._name(c) for c in chain]
        if step is None and not chain:
            raise NotFound("concept not in path")
        reason = step.reason if step else f"{self._name(cid)} is already secure for you, so it is not a step any more."
        text = reason + (f" Prerequisite chain to your goal: {' → '.join(names)}." if len(names) > 1 else "")
        return {"concept_id": cid, "name": self._name(cid), "reason": reason, "chain": chain, "chain_names": names,
                "blocks": [{"t": "p", "text": text}]}

    # ------------------------------------------------------------------- P5 explain differently / persona
    @traced
    def explain(self, learner_id: str, concept_id: Optional[str], mode: str) -> Dict[str, Any]:
        s = self._session(learner_id)
        cid = self._resolve(concept_id or s.get("current") or s["goal"])
        plan = self.engine.plan(s["goal"], self._state(s))
        with trace.step("graph", "engine.build_llm_context", concept=cid):
            ctx = self.engine.build_llm_context(cid, self._state(s), plan)
        return {**self.jobs.explain(ctx, mode, s["persona"]), "concept_id": cid}

    @traced
    def switch_persona(self, learner_id: str, persona: str) -> Dict[str, Any]:
        if persona not in {p["id"] for p in self.personas["personas"]}:
            raise NotFound(f"unknown persona {persona}")
        with self._llock(learner_id):
            s = self._session(learner_id)
            s["persona"], s["misses"] = persona, 0
            self.store.save_learner(learner_id, s)
        return {"persona": persona, "persona_view": self._persona_view(persona)}

    @traced
    def set_depth(self, learner_id: str, depth: str) -> Dict[str, Any]:
        if depth not in DEPTHS:
            raise NotFound(f"unknown depth {depth}")
        with self._llock(learner_id):
            s = self._session(learner_id)
            s["depth"] = depth
            self.store.save_learner(learner_id, s)
        return {"depth": depth}

    # ------------------------------------------------------------------- dashboard
    @traced
    def dashboard(self, learner_id: str) -> Dict[str, Any]:
        s = self._session(learner_id)
        plan = self._plan(s)
        fe = plan.to_frontend()
        concepts = s["state"].get("concepts", {})
        rows = []
        for cid, c in concepts.items():
            if cid not in self.engine:
                continue
            rows.append({"id": cid, "name": self._name(cid), "level": c.get("level"), "verified": c.get("verified"),
                         "confidence": c.get("confidence"), "domain": self.engine.node(cid).domain})
        ver = [r for r in rows if r["verified"]]
        counts = {
            "demonstrated": sum(1 for r in ver if r["level"] == "demonstrated"),
            "understood": sum(1 for r in ver if r["level"] == "understood"),
            "needs_revision": sum(1 for r in ver if r["level"] in ("emerging", "not_introduced")),
            "unverified_claims": sum(1 for r in rows if not r["verified"]),
            "remaining": len(plan.steps),
        }
        known = fe["summary"]["known"]
        total = known + len(plan.steps)
        ev = self.store.evidence(learner_id)
        misconceptions = []
        for e in reversed(ev):
            d = e["data"]
            if e["kind"] == "teach_back":
                for m in d.get("misconceptions", [])[:2]:
                    misconceptions.append({"concept_id": e["concept_id"], "name": self._name(e["concept_id"]), "text": m, "at": e["at"]})
            elif e["kind"] in ("check", "diagnostic") and d.get("correct") is False:
                misconceptions.append({"concept_id": e["concept_id"], "name": self._name(e["concept_id"]),
                                       "text": f"Missed: {d.get('question', 'a knowledge check')}", "at": e["at"]})
            if len(misconceptions) >= 8:
                break
        nxt = plan.next_step(s["completed"])
        activity = [{"kind": e["kind"], "concept_id": e["concept_id"], "name": self._name(e["concept_id"]),
                     "correct": e["data"].get("correct"), "level": e["data"].get("level"), "at": e["at"]}
                    for e in reversed(ev[-30:])]
        return {"goal": {"id": s["goal"], "name": self._name(s["goal"])}, "counts": counts,
                "progress": round(known / total, 3) if total else 1.0, "known_in_scope": known, "total_in_scope": total,
                "mastery": sorted(rows, key=lambda r: (not r["verified"], r["name"])), "misconceptions": misconceptions,
                "activity": activity,
                "next": {"id": nxt.concept_id, "name": nxt.name, "reason": nxt.reason} if nxt else None,
                "next_topics": [{"id": t, "name": self._name(t)} for t in fe["next_topics"][:6]],
                "persona": self._persona_view(s["persona"]), "depth": s["depth"], "plan": fe}

    def reset(self, learner_id: str) -> Dict[str, Any]:
        self.store.delete_learner(learner_id)
        return {"ok": True}

    def close(self) -> None:
        self._pool.shutdown(wait=False, cancel_futures=True)
