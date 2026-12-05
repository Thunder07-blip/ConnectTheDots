"""Gemini jobs J1, J3, J4, J6 (+ J8 repair). Each = prompt + schema + validation. No job decides control flow."""
from __future__ import annotations

import json
import logging
import time
from typing import Any, Dict, List, Optional

from pydantic import ValidationError

from .llm import LLM, LLMError
from .schemas import Extraction, Grade, validate_blocks

log = logging.getLogger("ctd.jobs")

LESSON_SHAPE = ('{"concept_id": str, "title": str, "blocks": [ {"t":"p","text":str} | '
                '{"t":"connect","known":[str],"target":str,"limit":str} | {"t":"math","title":str,"lines":[str]} | '
                '{"t":"code","title":str,"code":str} | {"t":"levels","active":int} | '
                '{"t":"check","id":str,"concept":str,"q":str,"options":[str],"correct":int,"right":str,"wrong":str} ]}')


class Jobs:
    def __init__(self, llm: LLM, engine, personas: Dict[str, Any]):
        self.llm, self.engine, self.personas = llm, engine, personas

    def _call(self, job: str, tier: str, system: str, payload: Dict[str, Any], shape: str) -> Dict[str, Any]:
        t0 = time.time()
        out = self.llm.complete_json(job, tier, system, payload, shape)
        log.info("job=%s tier=%s provider=%s ms=%d", job, tier, self.llm.name, (time.time() - t0) * 1000)
        return out

    def persona_system(self, persona_id: str) -> str:
        p = next((x for x in self.personas["personas"] if x["id"] == persona_id), None) or self.personas["personas"][0]
        rules = "\n".join("- " + r for r in self.personas["shared_rules"])
        return (f"You are {p['name']}, a tutor. Style: {p['style']}\nRules:\n{rules}\n"
                "Output JSON only. Never output code to execute, coordinates, hex colours or computed numbers.")

    # J1 -------------------------------------------------------------------
    def extract_claims(self, text: str) -> List[str]:
        out = self._call("j1_extract", "fast",
                         "Extract the ML concepts the learner says they know. Output JSON only.",
                         {"text": text[:2000]}, '{"claims":[{"phrase":str,"level_claimed":str}]}')
        return [c.phrase for c in Extraction.model_validate(out).claims][:30]

    # J3 -------------------------------------------------------------------
    def grade(self, question: str, answer: str, rubric_keywords: List[str]) -> Grade:
        out = self._call("j3_grade", "strong", "Grade the learner's answer against the rubric. Output JSON only.",
                         {"question": question, "answer": answer[:2000], "rubric_keywords": rubric_keywords},
                         '{"level":"not_introduced|emerging|understood|demonstrated","confidence":0-1,'
                         '"strengths":[str],"misconceptions":[str],"next_action":str}')
        return Grade.model_validate(out)

    # J4 + validators + J8 + fallback ladder ----------------------------------
    def write_lesson(self, ctx, persona_id: str, depth: str, chunks: Optional[List[str]] = None) -> Dict[str, Any]:
        payload = {"context": ctx.to_dict(), "context_prompt": ctx.to_prompt(), "persona": persona_id,
                   "depth": depth, "reference_chunks": chunks or []}
        system = self.persona_system(persona_id)
        issues: List[str] = []
        raw: Dict[str, Any] = {}
        for attempt in range(2):  # first try, then ONE repair
            try:
                if attempt == 0:
                    raw = self._call("j4_lesson", "strong", system, payload, LESSON_SHAPE)
                else:
                    raw = self._call("j8_repair", "strong", system,
                                     {"invalid": raw, "validator_errors": issues}, LESSON_SHAPE)
                blocks, issues = validate_blocks(raw.get("blocks", []), self.engine, ctx.allowed_concept_ids)
                if not issues:
                    return {"concept_id": ctx.current["id"], "title": raw.get("title", ctx.current["name"]),
                            "persona": persona_id, "blocks": blocks, "degraded": False}
            except (LLMError, ValidationError, AttributeError, TypeError) as exc:
                issues = [str(exc)]
                log.warning("lesson attempt %d failed: %s", attempt, exc)
        return self.fallback_lesson(ctx, persona_id, issues)

    @staticmethod
    def fallback_lesson(ctx, persona_id: str, issues: List[str]) -> Dict[str, Any]:
        """Last rung: a plain card straight from the graph. Never a raw error."""
        c = ctx.current
        return {"concept_id": c["id"], "title": c["name"], "persona": persona_id, "degraded": True,
                "issues": issues,
                "blocks": [{"t": "p", "text": f"{c['name']}: {c['definition']}"},
                           {"t": "p", "text": c.get("reason") or ""}]}

    # J6 --------------------------------------------------------------------
    def followup(self, ctx, question: str, persona_id: str) -> List[Dict[str, Any]]:
        try:
            out = self._call("j6_followup", "fast", self.persona_system(persona_id),
                             {"context_prompt": ctx.to_prompt(), "context": ctx.to_dict(), "question": question[:1000]},
                             '{"blocks":[{"t":"p","text":str}]}')
            blocks, _ = validate_blocks(out.get("blocks", []), self.engine, ctx.allowed_concept_ids,
                                        require_connect_and_check=False)
            if blocks:
                return blocks
        except (LLMError, ValidationError, AttributeError, TypeError) as exc:
            log.warning("followup failed: %s", exc)
        c = ctx.current
        return [{"t": "p", "text": f"{c['name']}: {c['definition']}"}]
