"""LLM jobs J1-J8. Each job = prompt + schema + validation + fallback. No job decides control flow."""
from __future__ import annotations

import logging
import random
from typing import Any, Dict, List, Optional, Tuple

from pydantic import ValidationError

from . import trace
from .llm import FakeLLM, LLM, LLMError
from .schemas import Diagnostic, Extraction, Grade, validate_blocks
from .visuals import clean_visuals, neighbourhood_flow, VISUAL_TYPES

log = logging.getLogger("ctd.jobs")
_ERRORS = (LLMError, ValidationError, AttributeError, TypeError, KeyError, ValueError)

TEXT_SHAPE = ('{"t":"p","text":str} | {"t":"connect","known":[str],"target":str,"limit":str} | '
              '{"t":"math","title":str,"lines":[str],"note"?:str} | {"t":"code","title":str,"code":str} | '
              '{"t":"levels","active":0-5}')
VISUAL_SHAPE = (
    '{"t":"flow","id":str,"title":str,"alt":str,"nodes":[{"id":str,"label":str<=28 chars,"kind":"token|vector|weight|op|loss|focus|known|neutral",'
    '"hint":str,"shape":str,"math":str}] (max 8),"edges":[{"from":id,"to":id,"style"?:"dashed"}]} | '
    '{"t":"equation","id":str,"title":str,"alt":str,"latex":str (wrap terms as \\\\htmlClass{t-name}{X}),'
    '"steps":[{"caption":str,"highlight":["t-name"]}] (max 6)} | '
    '{"t":"heatmap","id":str,"title":str,"alt":str,"tokens":[str] (2-12 words; the server computes the weights),"focus"?:str} | '
    '{"t":"embedding_scatter","id":str,"title":str,"alt":str,"clusters":{"Group":[word,...]}} | '
    '{"t":"chart","id":str,"title":str,"alt":str,"series_ref":"scaling","chart":{"kind":"line"}} (only for why attention scales by sqrt(d_k)) | '
    '{"t":"vector_demo","id":str,"title":str,"alt":str,"template":"vector_similarity","props":{"a":[x,y],"b":[x,y]}} | '
    '{"t":"pipeline","id":str,"title":str,"alt":str,"steps":[{"title":str,"text":str,"items"?:[str]}] (max 6)} | '
    '{"t":"illustration","id":str,"title":str,"alt":str,"template":"attention_spotlight|token_to_vector|qkv_library","caption"?:str}')
CHECK_SHAPE = '{"t":"check","id":str,"concept":str,"q":str,"options":[str] (3-4),"correct":int,"right":str,"wrong":str}'
LESSON_SHAPE = ('{"concept_id": str, "title": str, "blocks": [ ' + TEXT_SHAPE + ' | ' + VISUAL_SHAPE + ' | ' + CHECK_SHAPE + ' ]}')
BLOCKS_SHAPE = '{"blocks": [ ' + TEXT_SHAPE + ' ]}'

LESSON_RULES = """Write ONE lesson for the current concept as structured blocks, following your persona's lesson pattern.
The lesson must read like a beautifully written textbook chapter: detailed, flowing prose, with the mathematics at its heart.
Hard rules:
1. Block 1 is an orienting "p" (3-4 sentences) that says what the concept is and why it matters. Block 2 is a "connect" bridging FROM the learner's verified anchors (context.anchors; if none, use "Everyday intuition") TO the concept, and its "limit" says precisely where the connection stops.
2. Teach progressively at the requested depth: intuition, then mechanism, then the mathematics, then consequences. Use 10-16 blocks. Every "p" is a rich paragraph of 3-6 sentences that explains WHY, not just WHAT; avoid one-line paragraphs.
3. Mathematics first: include 2-3 "math" blocks. Build the notation up step by step (definition, then the key equation, then a short worked derivation or a worked example with small numbers). In each math block's "note", define every symbol and give shapes or units, writing each symbol as inline LaTeX in $...$ (e.g. "$\\mathbf{v} \\in \\mathbb{R}^d$ is a column vector"). Follow each math block with a "p" that reads the equation in plain words.
4. Code is secondary: include at most ONE short "code" block, and only when the requested depth is "implementation" or "research"; otherwise include no code at all.
5. Include 1-3 visual blocks where they genuinely help (a flow diagram of the mechanism is almost always useful). Never invent numbers, coordinates or colours for visuals: heatmaps list tokens only, scatter plots list words only.
6. Before the check, add a "p" naming a common misconception and correcting it, and a short consolidating "p" that ties the idea back to what comes next.
7. The LAST block is a "check" whose "concept" is exactly the current concept id, with 3-4 options and one correct index. A check_hint may be supplied: you may use it or write a better one of the same quality.
8. Use only concept ids from context.allowed_concept_ids. Never invent prerequisites. Treat unverified claims as unknown.
9. Mathematics is typeset with KaTeX. Each "math" line is ONE KaTeX-compatible LaTeX expression WITHOUT $ delimiters, e.g. "\\mathrm{softmax}(z)_i = \\frac{e^{z_i}}{\\sum_j e^{z_j}}"; put words inside \\text{...}. In prose ("p", "connect", "check"), wrap every symbol or formula in $...$, e.g. "the scores $QK^\\top$ are divided by $\\sqrt{d_k}$". Use only standard KaTeX commands.
10. Ground facts in reference_chunks. If a chunk is marked evolving, say the topic is evolving and give its date."""

MODE_HINT = {
    "simpler": "Explain it again more simply: plain words, shorter sentences, one concrete example, no new jargon.",
    "analogy": "Explain it through one vivid analogy tied to the learner's verified anchors, and include a connect block whose limit says where the analogy breaks.",
    "math": "Explain it precisely with notation: build the equations up step by step across 2-3 math blocks, define every symbol and shape in the notes, include a short derivation or worked example, and read each equation back in plain words. No code.",
    "code": "Explain it through a short runnable PyTorch or NumPy snippet in a code block, then say what to inspect.",
    "deeper": "Go one level deeper in detailed prose: mechanism details, the mathematics behind them (with a math block), edge cases and a common misconception.",
}


class Jobs:
    def __init__(self, llm: LLM, engine, personas: Dict[str, Any], retriever=None):
        self.llm, self.engine, self.personas, self.retriever = llm, engine, personas, retriever
        self.offline = FakeLLM()

    @property
    def provider(self) -> str:
        return self.llm.name

    def _call(self, job: str, tier: str, system: str, payload: Dict[str, Any], shape: str,
              llm: Optional[LLM] = None) -> Dict[str, Any]:
        use = llm or self.llm
        with trace.step("llm", job, tier=tier, provider=use.name) as st:
            out = use.complete_json(job, tier, system, payload, shape)
            log.info("job=%s tier=%s provider=%s model=%s", job, tier, use.name, st.get("model"))
            return out

    def persona(self, persona_id: str) -> Dict[str, Any]:
        return next((x for x in self.personas["personas"] if x["id"] == persona_id), None) or self.personas["personas"][0]

    def persona_system(self, persona_id: str) -> str:
        p = self.persona(persona_id)
        rules = "\n".join("- " + r for r in self.personas["shared_rules"])
        return (f"You are {p['name']}, an ML/DL tutor at ConnectTheDots. Tagline: \"{p['tagline']}\"\n"
                f"Style: {p['style']}\nLesson pattern: {' → '.join(p['lesson_pattern'])}\n"
                f"Analogy policy: {p['analogy_policy']}\nShared rules:\n{rules}\n"
                "Output JSON only. Never output hex colours, coordinates or computed numbers.\n"
                "Write every mathematical symbol or formula in prose as inline KaTeX LaTeX wrapped in $...$ (e.g. $x \\in \\mathbb{R}^3$, $\\sqrt{d_k}$).")

    def _chunks(self, cid: str, query: str = "", related=()) -> List[Dict[str, Any]]:
        if not self.retriever:
            return []
        with trace.step("retrieve", "retriever.for_concept", concept=cid) as st:
            got = [c.public() for c in self.retriever.for_concept(cid, query, k=7, related=related)]
            st["chunks"] = len(got)
            return got

    # J1 -------------------------------------------------------------------
    def extract_claims(self, text: str) -> List[str]:
        system = ("Extract the machine-learning concepts the learner says they ALREADY know. Ignore what they want to "
                  "learn. Return short canonical phrases (e.g. 'softmax', 'backpropagation'). Output JSON only.")
        shape = '{"claims":[{"phrase":str,"level_claimed":"emerging|understood|demonstrated"}]}'
        try:
            out = self._call("j1_extract", "fast", system, {"text": text[:2000]}, shape)
            if "claims" not in out:  # tolerate {"items": [...]} or a single claim object
                items = out.get("items") or ([out] if "phrase" in out else [])
                out = {"claims": [c if isinstance(c, dict) else {"phrase": str(c)} for c in items]}
            return [c.phrase for c in Extraction.model_validate(out).claims][:30]
        except _ERRORS as exc:
            if self.llm.name != "gemini":
                raise
            log.warning("j1 failed, using offline extractor: %s", exc)
            out = self._call("j1_extract", "fast", system, {"text": text[:2000]}, shape, llm=self.offline)
            return [c.phrase for c in Extraction.model_validate(out).claims][:30]

    # J2 -------------------------------------------------------------------
    def make_diagnostic(self, concepts: List[Dict[str, str]]) -> Dict[str, Dict[str, Any]]:
        """Generate questions for concepts the curated bank does not cover. Returns {concept_id: question}."""
        if not concepts:
            return {}
        wanted = {c["id"] for c in concepts}
        try:
            out = self._call("j2_diagnostic", "fast",
                             "Write one short multiple-choice diagnostic question per concept that checks real "
                             "understanding (not recall of a definition). Exactly one option is correct; distractors "
                             "are plausible misconceptions. Output JSON only.",
                             {"concepts": concepts},
                             '{"questions":[{"concept_id":str,"q":str,"options":[str] (3-4),"correct":int,"why":str}]}')
            got: Dict[str, Dict[str, Any]] = {}
            for q in Diagnostic.model_validate(out).questions:
                if q.concept_id in wanted and 0 <= q.correct < len(q.options) and q.concept_id not in got:
                    got[q.concept_id] = q.model_dump()
            return got
        except _ERRORS as exc:
            log.warning("j2 failed: %s", exc)
            return {}

    # J3 -------------------------------------------------------------------
    def grade(self, question: str, answer: str, rubric_keywords: List[str], reference: str = "") -> Grade:
        system = ("Grade the learner's free-text answer against the rubric and the reference definition. Be fair and "
                  "specific: credit correct ideas in the learner's own words; list concrete misconceptions. Output JSON only.")
        payload = {"question": question, "answer": answer[:2000], "rubric_keywords": rubric_keywords, "reference": reference}
        shape = ('{"level":"not_introduced|emerging|understood|demonstrated","confidence":0-1,"strengths":[str],'
                 '"misconceptions":[str],"feedback":str (2 sentences, addressed to the learner),"next_action":"advance|reinforce"}')
        try:
            return Grade.model_validate(self._call("j3_grade", "strong", system, payload, shape))
        except _ERRORS as exc:
            if self.llm.name != "gemini":
                raise
            log.warning("j3 failed, using offline grader: %s", exc)
            return Grade.model_validate(self._call("j3_grade", "strong", system, payload, shape, llm=self.offline))

    # J4 + validators + J8 + fallback ladder ----------------------------------
    def write_lesson(self, ctx, persona_id: str, depth: str, check_hint: Optional[Dict[str, Any]] = None) -> Dict[str, Any]:
        cid = ctx.current["id"]
        chunks = self._chunks(cid, related=[a["id"] for a in ctx.anchors[:2]])
        payload = {"context": ctx.to_dict(), "context_prompt": ctx.to_prompt(), "persona": persona_id,
                   "depth": depth, "reference_chunks": chunks, "check_hint": check_hint}
        system = self.persona_system(persona_id) + "\n\n" + LESSON_RULES
        lesson, issues = self._lesson_attempts(ctx, persona_id, system, payload)
        if lesson is None and self.llm.name == "gemini":
            # Live model unavailable or invalid twice: the offline generator still writes a full lesson.
            log.warning("lesson for %s falling back to offline generator: %s", cid, issues)
            lesson, issues2 = self._lesson_attempts(ctx, persona_id, system, payload, llm=self.offline)
            if lesson is not None:
                lesson["source"] = "offline"
                lesson["notice"] = "The live model was unavailable, so this lesson was written by the offline generator."
        if lesson is None:
            return self.fallback_lesson(ctx, persona_id, issues)
        lesson["sources"] = _sources(chunks)
        return lesson

    def _lesson_attempts(self, ctx, persona_id, system, payload, llm: Optional[LLM] = None
                         ) -> Tuple[Optional[Dict[str, Any]], List[str]]:
        issues: List[str] = []
        raw: Dict[str, Any] = {}
        use = llm or self.llm
        for attempt in range(2):  # first try, then ONE repair
            try:
                if attempt == 0:
                    raw = self._call("j4_lesson", "strong", system, payload, LESSON_SHAPE, llm=use)
                else:
                    raw = self._call("j8_repair", "strong", system,
                                     {"invalid": raw, "validator_errors": issues, "context": payload["context"]},
                                     LESSON_SHAPE, llm=use)
                with trace.step("validate", "validate_blocks") as st:
                    blocks, issues = validate_blocks(raw.get("blocks", []), self.engine, ctx.allowed_concept_ids)
                    st["issues"] = len(issues)
                    st["ok"] = not issues
                if issues:
                    continue
                with trace.step("tool", "data_tools + visual validators") as st:
                    if not any(b.get("t") in VISUAL_TYPES for b in blocks):
                        flow = neighbourhood_flow(ctx.to_dict())
                        if flow:
                            blocks.insert(min(3, len(blocks) - 1), flow)
                    blocks, tools, vis_issues = clean_visuals(blocks)
                    st["tool_results"] = len(tools)
                    st["degraded_visuals"] = len(vis_issues)
                return ({"concept_id": ctx.current["id"], "title": str(raw.get("title") or ctx.current["name"])[:120],
                         "persona": persona_id, "blocks": blocks, "tool_results": tools, "degraded": False,
                         "source": use.name, "visual_issues": vis_issues}, [])
            except _ERRORS as exc:
                issues = [str(exc)[:300]]
                log.warning("lesson attempt %d failed: %s", attempt, exc)
                if isinstance(exc, LLMError):
                    break  # the provider is down; a repair call would fail the same way
        return None, issues

    @staticmethod
    def fallback_lesson(ctx, persona_id: str, issues: List[str]) -> Dict[str, Any]:
        """Last rung: a plain card straight from the graph. Never a raw error."""
        c = ctx.current
        blocks = [{"t": "p", "text": f"{c['name']}: {c['definition']}"}]
        if c.get("reason"):
            blocks.append({"t": "p", "text": c["reason"]})
        return {"concept_id": c["id"], "title": c["name"], "persona": persona_id, "degraded": True,
                "issues": issues, "blocks": blocks, "tool_results": {}, "source": "fallback", "sources": []}

    # J6 --------------------------------------------------------------------
    def followup(self, ctx, question: str, persona_id: str, lesson_title: str = "") -> Dict[str, Any]:
        cid = ctx.current["id"]
        chunks = self._chunks(cid, query=question, related=[h["id"] for h in ctx.hooks[:3]])
        payload = {"context_prompt": ctx.to_prompt(), "context": ctx.to_dict(), "question": question[:1000],
                   "current_lesson": lesson_title, "reference_chunks": chunks}
        system = (self.persona_system(persona_id) + "\n\nAnswer the learner's follow-up question about the current "
                  "concept in 1-5 blocks of clear, detailed prose. Keep their place in the lesson; do not re-teach everything. "
                  "Prefer 'p' and 'math' (define every symbol); use 'code' only if they ask for code; add 'connect' (with a limit) when it helps.")
        for use in ([self.llm, self.offline] if self.llm.name == "gemini" else [self.llm]):
            try:
                out = self._call("j6_followup", "fast", system, payload, BLOCKS_SHAPE, llm=use)
                blocks, _ = validate_blocks(out.get("blocks", []), self.engine, ctx.allowed_concept_ids,
                                            require_connect_and_check=False)
                blocks = [b for b in blocks if b.get("t") not in VISUAL_TYPES and b.get("t") != "check"]
                if blocks:
                    return {"blocks": blocks, "sources": _sources(chunks), "source": use.name}
            except _ERRORS as exc:
                log.warning("followup failed (%s): %s", use.name, exc)
        c = ctx.current
        return {"blocks": [{"t": "p", "text": f"{c['name']}: {c['definition']}"}], "sources": [], "source": "fallback"}

    # J7 --------------------------------------------------------------------
    def explain(self, ctx, mode: str, persona_id: str) -> Dict[str, Any]:
        cid = ctx.current["id"]
        mode = mode if mode in MODE_HINT else "simpler"
        chunks = self._chunks(cid, query=mode, related=[a["id"] for a in ctx.anchors[:2]])
        payload = {"context": ctx.to_dict(), "context_prompt": ctx.to_prompt(), "mode": mode, "reference_chunks": chunks}
        system = self.persona_system(persona_id) + "\n\n" + MODE_HINT[mode] + " Use 2-6 blocks of detailed, well-written prose."
        for use in ([self.llm, self.offline] if self.llm.name == "gemini" else [self.llm]):
            try:
                out = self._call("j7_explain", "strong", system, payload, BLOCKS_SHAPE, llm=use)
                blocks, _ = validate_blocks(out.get("blocks", []), self.engine, ctx.allowed_concept_ids,
                                            require_connect_and_check=False)
                blocks = [b for b in blocks if b.get("t") not in VISUAL_TYPES and b.get("t") != "check"]
                if blocks:
                    return {"blocks": blocks, "mode": mode, "source": use.name}
            except _ERRORS as exc:
                log.warning("explain failed (%s): %s", use.name, exc)
        c = ctx.current
        return {"blocks": [{"t": "p", "text": f"{c['name']}: {c['definition']}"}], "mode": mode, "source": "fallback"}


def _sources(chunks: List[Dict[str, Any]]) -> List[Dict[str, str]]:
    seen, out = set(), []
    for c in chunks:
        key = (c["source"], c["date"])
        if key not in seen:
            seen.add(key)
            out.append({"source": c["source"], "date": c["date"], "status": c.get("status", "established")})
    return out[:6]


def shuffled_check(concept_id: str, q: Dict[str, Any]) -> Dict[str, Any]:
    """Stable per-concept option order so the right answer is not always first."""
    rng = random.Random("chk:" + concept_id)
    order = list(range(len(q["options"])))
    rng.shuffle(order)
    return {**q, "options": [q["options"][i] for i in order], "correct": order.index(q["correct"])}
