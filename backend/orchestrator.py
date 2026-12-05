"""Deterministic orchestrator: a learner action selects a fixed pipeline (P1-P6). The LLM never
chooses the next step; it only fills content for jobs J1/J3/J4/J6."""
from __future__ import annotations

import hashlib
import json
import random
from typing import Any, Dict, List, Optional

from . import config as _config  # noqa: F401
from graph_engine import GraphEngine, LearnerState, Mastery

from .jobs import Jobs
from .store import Store
from .tools import attention_tool

DEFAULT_GOAL = "transformer_architecture"


class NotFound(Exception):
    pass


class Orchestrator:
    def __init__(self, engine: GraphEngine, jobs: Jobs, store: Store, personas: Dict[str, Any]):
        self.engine, self.jobs, self.store, self.personas = engine, jobs, store, personas

    # ---------------------------------------------------------------- helpers
    def _session(self, lid: str) -> Dict[str, Any]:
        s = self.store.load_learner(lid)
        if s is None:
            raise NotFound(f"unknown learner {lid}")
        return s

    def _state(self, s) -> LearnerState:
        return LearnerState.from_dict(s["state"])

    def _plan(self, s):
        return self.engine.plan(s["goal"], self._state(s))

    def _concept_view(self, cid: str) -> Dict[str, Any]:
        n = self.engine.node(cid)
        return {"id": cid, "name": n.name, "definition": n.definition}

    def _diagnostic(self, cid: str) -> Dict[str, Any]:
        """Question bank (deterministic): pick the right definition among distractors from other concepts."""
        n = self.engine.node(cid)
        rng = random.Random(cid)  # stable per concept
        others = [x for x in self.engine.topological_order() if x != cid
                  and self.engine.node(x).domain == n.domain] or [x for x in self.engine.topological_order() if x != cid]
        opts = [n.definition] + [self.engine.node(x).definition for x in rng.sample(others, 2)]
        order = list(range(3))
        rng.shuffle(order)
        return {"id": f"dx-{cid}", "concept_id": cid, "q": f"Which statement describes {n.name}?",
                "options": [opts[i] for i in order], "correct": order.index(0)}

    # ------------------------------------------------------------------- P1
    def start(self, learner_id: str, background: str, goal: str = DEFAULT_GOAL,
              persona: Optional[str] = None) -> Dict[str, Any]:
        goal_res = self.engine.resolve(goal)
        if not goal_res.concept_id:
            return {"status": "goal_unresolved", "candidates": goal_res.candidates}
        phrases = self.jobs.extract_claims(background)
        resolved, unresolved = [], []
        for ph, r in zip(phrases, self.engine.resolve_many(phrases)):
            if r.status in ("exact", "fuzzy") and r.concept_id:
                resolved.append(r.concept_id)
            else:
                unresolved.append({"phrase": ph, "status": r.status,
                                   "candidates": [{"id": c, "name": self.engine.node(c).name} for c, _ in r.candidates[:3]]})
        learner = LearnerState.from_self_report(resolved)
        s = {"state": learner.to_dict(), "goal": goal_res.concept_id,
             "persona": persona or self.personas["default_persona"], "depth": "intuition",
             "completed": [], "pending": {}, "misses": 0}
        plan = self.engine.plan(s["goal"], learner)
        for st in plan.steps:  # claimed items become 'verify' steps -> diagnostic questions
            if st.action == "verify":
                q = self._diagnostic(st.concept_id)
                s["pending"][q["id"]] = q
        self.store.save_learner(learner_id, s)
        return {"status": "ok", "claims_resolved": resolved, "needs_clarification": unresolved,
                "diagnostic": [self._public_q(q) for q in s["pending"].values()],
                "plan": plan.to_frontend()}

    @staticmethod
    def _public_q(q): return {k: v for k, v in q.items() if k != "correct"}

    def answer_diagnostic(self, learner_id: str, question_id: str, choice: int) -> Dict[str, Any]:
        s = self._session(learner_id)
        q = s["pending"].pop(question_id, None)
        if q is None:
            raise NotFound(f"no pending question {question_id}")
        ok = choice == q["correct"]
        state = self._state(s).with_assessment(q["concept_id"], Mastery.UNDERSTOOD if ok else Mastery.EMERGING,
                                                0.7 if ok else 0.4)
        s["state"] = state.to_dict()
        self.store.add_evidence(learner_id, q["concept_id"], "diagnostic", {"choice": choice, "correct": ok})
        self.store.save_learner(learner_id, s)
        return {"correct": ok, "correct_index": q["correct"], "remaining": len(s["pending"]), "plan": self._plan(s).to_frontend()}

    def get_plan(self, learner_id: str) -> Dict[str, Any]:  # P6 resume = reload + replan
        s = self._session(learner_id)
        plan = self._plan(s)
        nxt = plan.next_step(s["completed"])
        return {"plan": plan.to_frontend(), "next_concept": nxt.concept_id if nxt else None,
                "completed": s["completed"], "persona": s["persona"], "learner": s["state"]}

    # ------------------------------------------------------------------- P2
    def lesson(self, learner_id: str, concept_id: Optional[str] = None, depth: Optional[str] = None,
               persona: Optional[str] = None) -> Dict[str, Any]:
        s = self._session(learner_id)
        plan = self._plan(s)
        if concept_id is None:
            nxt = plan.next_step(s["completed"])
            if nxt is None:
                return {"status": "path_complete"}
            concept_id = nxt.concept_id
        cid, _ = self.engine._require(concept_id)
        persona, depth = persona or s["persona"], depth or s["depth"]
        ctx = self.engine.build_llm_context(cid, self._state(s), plan)
        anchors = sorted(a["id"] for a in ctx.anchors)
        key = hashlib.sha256(json.dumps([cid, depth, persona, anchors, self.jobs.llm.name]).encode()).hexdigest()
        lesson = self.store.get_lesson(key)
        if lesson is None:
            lesson = self.jobs.write_lesson(ctx, persona, depth)
            lesson["tool_results"] = self._tool_results(lesson)
            if not lesson.get("degraded"):  # never cache a degraded lesson
                self.store.put_lesson(key, lesson)
        s["current"] = cid
        s["lesson_key"] = key
        self.store.save_learner(learner_id, s)
        return {"status": "ok", "lesson": self._public_lesson(lesson), "lesson_key": key}

    @staticmethod
    def _tool_results(lesson) -> Dict[str, Any]:
        """Numbers come from code, never the model: resolve every *_ref the lesson uses."""
        out: Dict[str, Any] = {}
        for b in lesson["blocks"]:
            ref = b.get("matrix_ref")
            if ref:
                out[ref] = attention_tool(b.get("tokens") or ["a", "b", "c"])
        return out

    @staticmethod
    def _public_lesson(lesson):
        """Strip answers from check blocks? The client grades via /check, so remove `correct`."""
        blocks = [({k: v for k, v in b.items() if k != "correct"} if b.get("t") == "check" else b)
                  for b in lesson["blocks"]]
        return {**lesson, "blocks": blocks}

    # ------------------------------------------------------------------- P3
    def check(self, learner_id: str, lesson_key: str, check_id: str, choice: int) -> Dict[str, Any]:
        s = self._session(learner_id)
        lesson = self.store.get_lesson(lesson_key)
        blk = next((b for b in (lesson or {}).get("blocks", []) if b.get("t") == "check" and b["id"] == check_id), None)
        if blk is None:
            raise NotFound("check not found")
        ok = choice == blk["correct"]
        cid = blk["concept"]
        level = Mastery.UNDERSTOOD if ok else Mastery.EMERGING
        s["state"] = self._state(s).with_assessment(cid, level, 0.8 if ok else 0.4).to_dict()
        s["misses"] = 0 if ok else s.get("misses", 0) + 1
        if ok and cid not in s["completed"]:
            s["completed"].append(cid)
        self.store.add_evidence(learner_id, cid, "check", {"choice": choice, "correct": ok})
        self.store.save_learner(learner_id, s)
        plan = self._plan(s)
        nxt = plan.next_step(s["completed"])
        return {"correct": ok, "correct_index": blk["correct"], "feedback": blk["right"] if ok else blk["wrong"],
                "concept_level": level.name.lower(), "offer_persona_switch": s["misses"] >= 2,
                "next_concept": nxt.concept_id if nxt else None, "plan": plan.to_frontend()}

    def teach_back(self, learner_id: str, concept_id: str, answer: str) -> Dict[str, Any]:
        """Free-text answer graded by J3 against a rubric derived from the graph definition."""
        import re
        s = self._session(learner_id)
        cid, _ = self.engine._require(concept_id)
        n = self.engine.node(cid)
        stop = {"the", "a", "an", "of", "and", "to", "in", "is", "it", "by", "for", "on", "from", "that", "with", "as", "are"}
        kw = [w for w in dict.fromkeys(re.findall(r"[a-z]{4,}", (n.name + " " + n.definition).lower())) if w not in stop][:8]
        g = self.jobs.grade(f"Explain {n.name} in your own words.", answer, kw)
        s["state"] = self._state(s).with_assessment(cid, g.level, g.confidence).to_dict()
        if g.level in ("understood", "demonstrated") and cid not in s["completed"]:
            s["completed"].append(cid)
        self.store.add_evidence(learner_id, cid, "teach_back", g.model_dump())
        self.store.save_learner(learner_id, s)
        return {**g.model_dump(), "plan": self._plan(s).to_frontend()}

    # ------------------------------------------------------------------- P4
    def followup(self, learner_id: str, concept_id: str, question: str) -> Dict[str, Any]:
        s = self._session(learner_id)
        ctx = self.engine.build_llm_context(concept_id, self._state(s))  # no plan: no replanning
        return {"blocks": self.jobs.followup(ctx, question, s["persona"])}

    def why(self, learner_id: str, concept_id: str) -> Dict[str, Any]:
        """'Why is X in my path?' is answered by the graph, not the LLM."""
        s = self._session(learner_id)
        step = self._plan(s).step(concept_id)
        if step is None:
            raise NotFound("concept not in path")
        return {"concept_id": concept_id, "reason": step.reason}

    # ------------------------------------------------------------------- P5
    def switch_persona(self, learner_id: str, persona: str) -> Dict[str, Any]:
        if persona not in {p["id"] for p in self.personas["personas"]}:
            raise NotFound(f"unknown persona {persona}")
        s = self._session(learner_id)
        s["persona"], s["misses"] = persona, 0
        self.store.save_learner(learner_id, s)
        return {"persona": persona}
