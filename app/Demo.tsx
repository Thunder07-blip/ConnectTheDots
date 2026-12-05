"use client";
import { useEffect, useRef, useState } from "react";
import { api, type Learner, type Plan } from "./api";
import { CONCEPTS, PATH, REPLIES, STATE_LABEL, route, type Block, type Concept, type State } from "./data";

type Grader = (choice: number) => Promise<{ correct: boolean; correct_index: number; feedback?: string }>;
type Msg = { id: number; role: "user" | "ai"; text?: string; blocks?: Block[]; chips?: string[] };
const START = "I know tokens, embeddings, vector spaces and next-token prediction. Teach me Transformers.";
const LEVELS = ["Intuition", "Concept", "Mechanism", "Math", "Code", "Research"];
const RANK: State[] = ["new", "emerging", "understood", "demonstrated"];

function Check({ b, onAnswer, grader }: { b: Extract<Block, { t: "check" }>; onAnswer: (c: string, ok: boolean, id: string) => void; grader?: Grader }) {
  const [sel, setSel] = useState<number | null>(null);
  const [res, setRes] = useState<{ correct: boolean; correct_index: number; feedback?: string } | null>(null);
  const done = sel !== null && (!grader || res !== null);
  const correctIdx = grader ? res?.correct_index ?? -1 : b.correct;
  const pick = async (i: number) => {
    setSel(i);
    if (!grader) return onAnswer(b.concept, i === b.correct, b.id);
    try { const r = await grader(i); setRes(r); onAnswer(b.concept, r.correct, b.id); }
    catch { setSel(null); }
  };
  return (
    <div className="card check">
      <div className="cardhead">Knowledge check</div>
      <p className="q">{b.q}</p>
      {b.options.map((o, i) => (
        <button key={i} disabled={sel !== null} onClick={() => pick(i)}
          className={"opt" + (done && i === correctIdx ? " good" : "") + (done && sel === i && i !== correctIdx ? " bad" : "")}>
          {o}
        </button>
      ))}
      {done && <p className={"fb " + (sel === correctIdx ? "okfb" : "badfb")}>{grader ? (res?.feedback || (res?.correct ? "Correct." : "Not quite.")) : sel === b.correct ? b.right : b.wrong}</p>}
    </div>
  );
}

function Blocks({ blocks, onAnswer, graderFor }: { blocks: Block[]; onAnswer: (c: string, ok: boolean, id: string) => void; graderFor?: (b: Extract<Block, { t: "check" }>) => Grader | undefined }) {
  return (<>{blocks.map((b, i) => {
    switch (b.t) {
      case "p": return <p key={i} className="para">{b.text}</p>;
      case "connect": return (
        <div key={i} className="card connect">
          <div className="bridge">
            <div className="chips">{b.known.map(k => <span key={k} className="node known">{k}</span>)}</div>
            <svg viewBox="0 0 80 24" className="arrow" aria-hidden><path d="M2 12h66m0 0-8-7m8 7-8 7" /></svg>
            <span className="node target">{b.target}</span>
          </div>
          <p className="limit"><b>Where the connection stops.</b> {b.limit}</p>
        </div>);
      case "math": return (
        <div key={i} className="card"><div className="cardhead">{b.title}</div>
          <pre className="mathpre">{b.lines.join("\n")}</pre>{b.note && <p className="note">{b.note}</p>}</div>);
      case "code": return (
        <div key={i} className="card code"><div className="cardhead">{b.title}</div><pre>{b.code}</pre></div>);
      case "levels": return (
        <div key={i} className="levels" role="tablist" aria-label="Explanation depth">
          {LEVELS.map((l, n) => <span key={l} className={"lvl" + (n === b.active ? " on" : n < b.active ? " past" : "")}>{l}</span>)}
        </div>);
      case "check": return <Check key={i} b={b} onAnswer={onAnswer} grader={graderFor?.(b)} />;
      case "path": return (
        <ol key={i} className="card pathlist">{b.items.map(x => <li key={x}>{x}</li>)}</ol>);
      case "profile": return (
        <div key={i} className="card"><div className="cardhead">Verified, not self-reported</div>
          {b.rows.map(([n, s]) => <div key={n} className="prow"><span>{n}</span><span className={"pill " + s.toLowerCase().replace(" ", "")}>{s}</span></div>)}</div>);
    }
  })}</>);
}

export default function Demo() {
  const [concepts, setConcepts] = useState<Concept[]>(CONCEPTS);
  const [msgs, setMsgs] = useState<Msg[]>([{
    id: 0, role: "ai",
    text: "Hi, I'm your ML teacher. Tell me what you already understand and what you want to learn. I'll check what you know, find the missing connections, and teach from there.",
    chips: [START, "Why does attention need Query, Key and Value?", "Show the math"],
  }]);
  const [typing, setTyping] = useState(false);
  const [input, setInput] = useState("");
  const [tab, setTab] = useState<"chat" | "map">("chat");
  const end = useRef<HTMLDivElement>(null);
  // Live mode: the FastAPI orchestrator answers. If /api/health fails we stay on the scripted demo.
  const [live, setLive] = useState(false);
  const [llmName, setLlmName] = useState("");
  const lid = useRef("");
  const started = useRef(false);
  const current = useRef("");
  const names = useRef<Record<string, string>>({});
  const keys = useRef<Record<string, string>>({});   // check id -> lesson key
  useEffect(() => {
    api.health().then(h => { setLive(true); setConcepts([]); setLlmName(h.llm); lid.current = localStorage.getItem("ctd-id") || "u-" + Math.random().toString(36).slice(2, 10); localStorage.setItem("ctd-id", lid.current); }).catch(() => {});
  }, []);
  const id = useRef(1);
  useEffect(() => { end.current?.scrollIntoView({ behavior: "smooth", block: "end" }); }, [msgs, typing]);

  const aiMsg = (blocks: Block[], chips: string[] = []) => setMsgs(m => [...m, { id: id.current++, role: "ai", blocks, chips }]);
  const syncMap = (plan: Plan, learner: Learner) => {
    const toState = (cid: string): State => {
      const c = learner.concepts[cid]; if (!c) return "new";
      if (!c.verified) return "emerging";
      return c.level === "demonstrated" ? "demonstrated" : c.level === "understood" ? "understood" : c.level === "emerging" ? "emerging" : "new";
    };
    const steps = plan.stages.flatMap(s => s.steps);
    steps.forEach(s => { names.current[s.concept_id] = s.name; });
    setConcepts([
      ...Object.keys(learner.concepts).filter(k => !steps.some(s => s.concept_id === k)).map(k => ({ id: k, name: names.current[k] || k, state: toState(k), ask: "", note: "Known." })),
      ...steps.map(s => ({ id: s.concept_id, name: s.name, state: toState(s.concept_id), ask: `Teach me ${s.name}`, note: s.reason })),
    ]);
  };
  const refresh = async () => { const p = await api.plan(lid.current); syncMap(p.plan, p.learner); return p; };
  const graderFor = (b: Extract<Block, { t: "check" }>): Grader | undefined => {
    const L = lid.current;
    if (b.id.startsWith("dx-")) return async c => { const r = await api.diag(L, b.id, c); refresh(); return r; };
    const key = keys.current[b.id]; if (!key) return undefined;
    return async c => { const r = await api.check(L, key, b.id, c); refresh(); return r; };
  };
  const nextChips = async (): Promise<string[]> => {
    const p = await api.plan(lid.current);
    const n = p.next_concept && names.current[p.next_concept];
    return n ? [`Teach me ${n}`, `Why is ${n} in my path?`] : ["You finished the path"];
  };
  const resolveName = async (txt: string): Promise<string | null> => {
    const q = txt.trim().replace(/[?.]$/, "").toLowerCase();
    const hit = Object.entries(names.current).find(([, n]) => n.toLowerCase() === q);
    return hit ? hit[0] : (await api.resolve(txt)).concept_id;
  };
  const sendLive = async (t: string) => {
    try {
      if (!started.current) {
        const r = await api.start(lid.current, t);
        started.current = true;
        syncMap(r.plan, { concepts: {} });
        const steps = r.plan.stages.flatMap(s => s.steps);
        const blocks: Block[] = [{ t: "p", text: `I built a ${steps.length}-step path to Transformers. ${r.diagnostic.length ? "First, a quick check of what you said you know:" : ""}` }];
        r.needs_clarification.forEach(u => blocks.push({ t: "p", text: `I wasn't sure which concept “${u.phrase}” means (${u.candidates.map(c => c.name).join(", ")}). Name it more specifically if you like.` }));
        r.diagnostic.forEach(q => blocks.push({ t: "check", id: q.id, concept: q.concept_id, q: q.q, options: q.options, correct: -1, right: "", wrong: "" }));
        blocks.push({ t: "path", items: steps.slice(0, 12).map(s => s.name) });
        const p = await refresh();
        aiMsg(blocks, await nextChips()); void p; return;
      }
      const teach = /^teach me (.+)/i.exec(t);
      const why = /^why is (.+?) in my path/i.exec(t);
      if (teach || why) {
        const raw = (teach || why)![1];
        const cid = /next concept/i.test(raw) ? (await api.plan(lid.current)).next_concept : await resolveName(raw);
        if (!cid) return aiMsg([{ t: "p", text: "I couldn't match that to a concept in the graph." }]);
        if (why) { const r = await api.why(lid.current, cid); return aiMsg([{ t: "p", text: r.reason }], await nextChips()); }
        const r = await api.lesson(lid.current, cid);
        if (!r.lesson) return aiMsg([{ t: "p", text: "You've completed the path." }]);
        current.current = cid;
        r.lesson.blocks.forEach(b => { if (b.t === "check") keys.current[b.id] = r.lesson_key!; });
        return aiMsg(r.lesson.blocks.map(b => b.t === "check" ? { ...b, correct: -1 } : b), await nextChips());
      }
      if (!current.current) return aiMsg([{ t: "p", text: "Pick a concept first, e.g. “Teach me the next concept”." }], await nextChips());
      const r = await api.followup(lid.current, current.current, t);
      aiMsg(r.blocks, await nextChips());
    } catch {
      aiMsg([{ t: "p", text: "The tutor service didn't respond. Please try again." }]);
    } finally { setTyping(false); }
  };

  const send = (text: string) => {
    const t = text.trim(); if (!t || typing) return;
    setTab("chat"); setInput("");
    setMsgs(m => [...m, { id: id.current++, role: "user", text: t }]);
    setTyping(true);
    if (live) { void sendLive(t); return; }
    const r = REPLIES[route(t)];
    setTimeout(() => { setTyping(false); setMsgs(m => [...m, { id: id.current++, role: "ai", blocks: r.blocks, chips: r.chips }]); }, 900);
  };
  const answer = (cid: string, ok: boolean, qid: string) => {
    if (!ok) return;
    setConcepts(cs => cs.map(c => {
      if (c.id !== cid) return c;
      const to: State = qid === "c-quiz" ? "demonstrated" : "understood";
      return RANK.indexOf(to) > RANK.indexOf(c.state) ? { ...c, state: to, note: "Verified in this session." } : c;
    }));
  };
  const reset = () => {
    setConcepts(live ? [] : CONCEPTS); setMsgs(m => [m[0]]); started.current = false; current.current = "";
    if (live) { lid.current = "u-" + Math.random().toString(36).slice(2, 10); localStorage.setItem("ctd-id", lid.current); }
  };
  const pathIds = live ? concepts.map(c => c.id) : PATH; // live: verified-known concepts leave the plan, so count them too
  const learned = concepts.filter(c => pathIds.includes(c.id) && RANK.indexOf(c.state) >= 2).length;
  const last = msgs[msgs.length - 1];

  return (
    <div className="app">
      <header className="top">
        <div className="brand">
          <svg viewBox="0 0 40 24" width="40" height="24" aria-hidden><path d="M6 18 20 6l14 12" className="bl" /><circle cx="6" cy="18" r="4" className="d1" /><circle cx="20" cy="6" r="4" className="d2" /><circle cx="34" cy="18" r="4" className="d3" /></svg>
          <div><h1>ConnectTheDots AI</h1><span>Learn anything by connecting what you already know</span></div>
        </div>
        <div className="topr"><span className="demo">{live ? `Live · ${llmName === "fake" ? "offline stand-in LLM (no API key)" : llmName}` : "Interactive demo · scripted responses"}</span><button className="ghost" onClick={reset}>Restart demo</button></div>
      </header>

      <nav className="tabs"><button className={tab === "chat" ? "on" : ""} onClick={() => setTab("chat")}>Tutor</button><button className={tab === "map" ? "on" : ""} onClick={() => setTab("map")}>My map</button></nav>

      <main className="grid">
        <aside className={"side" + (tab === "map" ? " show" : "")}>
          <div className="sidehead"><h2>Goal: Transformers</h2>
            <div className="bar"><i style={{ width: `${pathIds.length ? (learned / pathIds.length) * 100 : 0}%` }} /></div>
            <small>{learned} of {pathIds.length} path concepts understood</small></div>
          <ul className="graph">
            {concepts.map(c => (
              <li key={c.id} className={"g " + c.state}>
                <button onClick={() => c.ask && send(c.ask)} disabled={!c.ask} title={c.note}>
                  <span className="dot" /><span className="gname">{c.name}</span>
                  <span className="gstate">{pathIds.includes(c.id) && c.state !== "understood" && c.state !== "demonstrated" ? "On path · " : ""}{STATE_LABEL[c.state]}</span>
                </button>
              </li>))}
          </ul>
          <p className="hint">Select any concept on your path to have it taught. Answering checks correctly updates your map.</p>
        </aside>

        <section className="chat">
          <div className="scroll">
            {msgs.map(m => m.role === "user" ? (
              <div key={m.id} className="row user"><div className="bubble">{m.text}</div></div>
            ) : (
              <div key={m.id} className="row ai"><div className="avatar">C</div>
                <div className="aibody">{m.text && <p className="para">{m.text}</p>}{m.blocks && <Blocks blocks={m.blocks} onAnswer={answer} graderFor={live ? graderFor : undefined} />}</div></div>
            ))}
            {typing && <div className="row ai"><div className="avatar">C</div><div className="dots"><i /><i /><i /></div></div>}
            {!typing && last?.role === "ai" && last.chips && (
              <div className="suggest">{last.chips.map(c => <button key={c} onClick={() => send(c)}>{c}</button>)}</div>)}
            <div ref={end} />
          </div>
          <form className="composer" onSubmit={e => { e.preventDefault(); send(input); }}>
            <input value={input} onChange={e => setInput(e.target.value)} placeholder="Ask anything, or try “Show the math”" aria-label="Message" />
            <button type="submit" disabled={!input.trim() || typing}>Send</button>
          </form>
        </section>
      </main>
    </div>
  );
}
