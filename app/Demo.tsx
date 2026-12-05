"use client";
import { useEffect, useRef, useState } from "react";
import { CONCEPTS, PATH, REPLIES, STATE_LABEL, route, type Block, type Concept, type State } from "./data";

type Msg = { id: number; role: "user" | "ai"; text?: string; blocks?: Block[]; chips?: string[] };
const START = "I know tokens, embeddings, vector spaces and next-token prediction. Teach me Transformers.";
const LEVELS = ["Intuition", "Concept", "Mechanism", "Math", "Code", "Research"];
const RANK: State[] = ["new", "emerging", "understood", "demonstrated"];

function Check({ b, onAnswer }: { b: Extract<Block, { t: "check" }>; onAnswer: (c: string, ok: boolean, id: string) => void }) {
  const [sel, setSel] = useState<number | null>(null);
  const done = sel !== null;
  return (
    <div className="card check">
      <div className="cardhead">Knowledge check</div>
      <p className="q">{b.q}</p>
      {b.options.map((o, i) => (
        <button key={i} disabled={done} onClick={() => { setSel(i); onAnswer(b.concept, i === b.correct, b.id); }}
          className={"opt" + (done && i === b.correct ? " good" : "") + (done && sel === i && i !== b.correct ? " bad" : "")}>
          {o}
        </button>
      ))}
      {done && <p className={"fb " + (sel === b.correct ? "okfb" : "badfb")}>{sel === b.correct ? b.right : b.wrong}</p>}
    </div>
  );
}

function Blocks({ blocks, onAnswer }: { blocks: Block[]; onAnswer: (c: string, ok: boolean, id: string) => void }) {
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
      case "check": return <Check key={i} b={b} onAnswer={onAnswer} />;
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
  const id = useRef(1);
  useEffect(() => { end.current?.scrollIntoView({ behavior: "smooth", block: "end" }); }, [msgs, typing]);

  const send = (text: string) => {
    const t = text.trim(); if (!t || typing) return;
    setTab("chat"); setInput("");
    setMsgs(m => [...m, { id: id.current++, role: "user", text: t }]);
    setTyping(true);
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
  const reset = () => { setConcepts(CONCEPTS); setMsgs(m => [m[0]]); };
  const learned = concepts.filter(c => PATH.includes(c.id) && RANK.indexOf(c.state) >= 2).length;
  const last = msgs[msgs.length - 1];

  return (
    <div className="app">
      <header className="top">
        <div className="brand">
          <svg viewBox="0 0 40 24" width="40" height="24" aria-hidden><path d="M6 18 20 6l14 12" className="bl" /><circle cx="6" cy="18" r="4" className="d1" /><circle cx="20" cy="6" r="4" className="d2" /><circle cx="34" cy="18" r="4" className="d3" /></svg>
          <div><h1>ConnectTheDots AI</h1><span>Learn anything by connecting what you already know</span></div>
        </div>
        <div className="topr"><span className="demo">Interactive demo · scripted responses</span><a className="ghost" href="/present" style={{ textDecoration: "none" }}>Presentation</a><button className="ghost" onClick={reset}>Restart demo</button></div>
      </header>

      <nav className="tabs"><button className={tab === "chat" ? "on" : ""} onClick={() => setTab("chat")}>Tutor</button><button className={tab === "map" ? "on" : ""} onClick={() => setTab("map")}>My map</button></nav>

      <main className="grid">
        <aside className={"side" + (tab === "map" ? " show" : "")}>
          <div className="sidehead"><h2>Goal: Transformers</h2>
            <div className="bar"><i style={{ width: `${(learned / PATH.length) * 100}%` }} /></div>
            <small>{learned} of {PATH.length} path concepts understood</small></div>
          <ul className="graph">
            {concepts.map(c => (
              <li key={c.id} className={"g " + c.state}>
                <button onClick={() => c.ask && send(c.ask)} disabled={!c.ask} title={c.note}>
                  <span className="dot" /><span className="gname">{c.name}</span>
                  <span className="gstate">{PATH.includes(c.id) && c.state !== "understood" && c.state !== "demonstrated" ? "On path · " : ""}{STATE_LABEL[c.state]}</span>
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
                <div className="aibody">{m.text && <p className="para">{m.text}</p>}{m.blocks && <Blocks blocks={m.blocks} onAnswer={answer} />}</div></div>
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
