"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import "./present.css";
import { SECTIONS, TOPIC, type Quiz, type Section } from "./content";
import { Diagram } from "./Diagrams";
import { Rich, RichInline, Tex, normaliseDelimiters } from "./Rich";
import { localAnswer } from "./tutor";

type Mode = "slides" | "report";
type Msg = { id: number; role: "user" | "tutor"; text: string; section?: string; quiz?: Quiz; follow?: string[]; source?: "local" | "live" };

const TOTAL = SECTIONS.length + 1; // cover + chapters

/* ───────────────────────────── shared pieces */

function QuizCard({ quiz }: { quiz: Quiz }) {
  const [sel, setSel] = useState<number | null>(null);
  return (
    <div className="px-quiz">
      <p className="px-quiz-q"><RichInline text={quiz.q} /></p>
      {quiz.options.map((o, i) => (
        <button key={i} disabled={sel !== null} onClick={() => setSel(i)}
          className={"px-opt" + (sel !== null && i === quiz.correct ? " good" : "") + (sel === i && i !== quiz.correct ? " bad" : "")}>
          <RichInline text={o} />
        </button>
      ))}
      {sel !== null && <p className={"px-fb " + (sel === quiz.correct ? "ok" : "no")}>{sel === quiz.correct ? "Correct. " : "Not quite. "}<RichInline text={quiz.why} /></p>}
    </div>
  );
}

function Hero({ s }: { s: Section }) {
  if (!s.hero) return null;
  return (
    <figure className={"px-hero" + (s.hero.t === "math" ? " math" : "")}>
      {s.hero.t === "diagram" ? <Diagram id={s.hero.id} /> : s.hero.latex.map((l, i) => <Tex key={i} src={l} display />)}
      <figcaption>{s.hero.caption}</figcaption>
    </figure>
  );
}

function CodeBlock({ code }: { code: { title: string; code: string } }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="px-codecard">
      <div className="px-codehead"><span>{code.title}</span>
        <button onClick={() => { navigator.clipboard?.writeText(code.code); setCopied(true); setTimeout(() => setCopied(false), 1500); }}>{copied ? "Copied" : "Copy"}</button></div>
      <pre><code>{code.code}</code></pre>
    </div>
  );
}

function Cover({ onStart }: { onStart?: () => void }) {
  return (
    <div className="px-cover">
      <p className="px-kicker">ConnectTheDots AI · Presentation</p>
      <h1>{TOPIC.title}</h1>
      <p className="px-sub">{TOPIC.subtitle}</p>
      <div className="px-path" aria-label="Where this topic sits in your concept graph">
        <div><small>You already know</small>{TOPIC.prerequisites.map(p => <span key={p} className="px-node known">{p}</span>)}</div>
        <svg viewBox="0 0 60 20" aria-hidden><path d="M2 10h50m0 0-7-6m7 6-7 6" /></svg>
        <div><small>Today</small><span className="px-node target">Encoder–Decoder</span></div>
        <svg viewBox="0 0 60 20" aria-hidden><path d="M2 10h50m0 0-7-6m7 6-7 6" /></svg>
        <div><small>Unlocks</small>{TOPIC.unlocks.map(p => <span key={p} className="px-node next">{p}</span>)}</div>
      </div>
      <div className="px-coverstats">
        <div><b>{SECTIONS.length}</b><span>chapters</span></div>
        <div><b>{SECTIONS.filter(s => s.hero?.t === "diagram").length}</b><span>architecture diagrams</span></div>
        <div><b>{SECTIONS.filter(s => s.code).length}</b><span>runnable code listings</span></div>
        <div><b>1</b><span>live tutor, ask anything</span></div>
      </div>
      {onStart && <button className="px-btn" onClick={onStart}>Start the presentation →</button>}
      <p className="px-hintline">← → to navigate · F fullscreen · T toggle tutor · D toggle deep dive</p>
    </div>
  );
}

/* ───────────────────────────── slide */

function Slide({ s, n, deep, setDeep }: { s: Section; n: number; deep: boolean; setDeep: (v: boolean) => void }) {
  return (
    <article className="px-slide" key={s.id}>
      <p className="px-kicker">{s.kicker} <span>· {n} / {SECTIONS.length}</span></p>
      <h2>{s.title}</h2>
      <div className="px-lead"><Rich text={s.lead} /></div>
      <div className={"px-split" + (!s.hero ? " solo" : s.hero.t === "diagram" ? " stack" : "")}>
        <ul className="px-bullets">{s.bullets.map((b, i) => <li key={i} style={{ animationDelay: `${i * 70}ms` }}><RichInline text={b} /></li>)}</ul>
        <Hero s={s} />
      </div>
      {!s.hero && s.code && <CodeBlock code={s.code} />}
      <button className="px-deepbtn" onClick={() => setDeep(!deep)} aria-expanded={deep}>
        {deep ? "Hide detailed explanation ▲" : "Show detailed explanation, math & examples ▼"}
      </button>
      {deep && (
        <div className="px-deep">
          <Rich text={s.body} />
          {s.hero && s.code && <CodeBlock code={s.code} />}
          {s.quiz && <div className="px-quizgrid">{s.quiz.map((q, i) => <QuizCard key={i} quiz={q} />)}</div>}
        </div>
      )}
    </article>
  );
}

/* ───────────────────────────── report */

function Report({ onJump }: { onJump: (i: number) => void }) {
  return (
    <div className="px-report">
      <header className="px-rhead">
        <p className="px-kicker">ConnectTheDots AI · Detailed report</p>
        <h1>{TOPIC.title}</h1>
        <p className="px-sub">{TOPIC.subtitle}</p>
        <div className="px-abstract">
          <h3>Abstract</h3>
          <Rich text={String.raw`This report develops the encoder–decoder architecture from first principles. It frames sequence transduction as conditional language modelling, $p(y\mid x)=\prod_t p(y_t\mid y_{<t},x)$; derives the 2014 RNN sequence-to-sequence model and its fixed-vector bottleneck; introduces additive attention as a learned soft alignment; and builds the full encoder–decoder Transformer, including scaled dot-product and multi-head attention, masking, positional encoding, tensor shapes and an exact parameter count. Training (teacher forcing, label smoothing, exposure bias), inference (greedy, beam search, sampling, KV caching), a complete PyTorch implementation, the wider encoder–decoder family (T5, BART, Whisper, U-Net, VAEs) and common misconceptions follow. Every numerical example is computed exactly; illustrative values are labelled as such.`} />
        </div>
        <nav className="px-rtoc" aria-label="Contents">
          <h3>Contents</h3>
          <ol>{SECTIONS.map((s, i) => <li key={s.id}><a href={"#r-" + s.id}>{s.title}</a> <button className="px-linkbtn" onClick={() => onJump(i + 1)}>present ▸</button></li>)}</ol>
        </nav>
      </header>
      {SECTIONS.map((s, i) => (
        <section key={s.id} id={"r-" + s.id} className="px-rsec">
          <p className="px-kicker">{s.kicker}</p>
          <h2>{i + 1}. {s.title}</h2>
          <div className="px-lead"><Rich text={s.lead} /></div>
          <div className="px-keypoints"><h4>Key points</h4><ul>{s.bullets.map((b, j) => <li key={j}><RichInline text={b} /></li>)}</ul></div>
          <Hero s={s} />
          <Rich text={s.body} />
          {s.code && <CodeBlock code={s.code} />}
          {s.quiz && <div className="px-quizgrid">{s.quiz.map((q, j) => <QuizCard key={j} quiz={q} />)}</div>}
        </section>
      ))}
    </div>
  );
}

/* ───────────────────────────── tutor */

type SR = { start: () => void; stop: () => void; onresult: (e: any) => void; onend: () => void; lang: string; interimResults: boolean };

function Tutor({ current, onJump, open, onClose }: { current: Section; onJump: (id: string) => void; open: boolean; onClose: () => void }) {
  const [live, setLive] = useState<{ live: boolean; model: string | null } | null>(null);
  const [msgs, setMsgs] = useState<Msg[]>([{
    id: 0, role: "tutor",
    text: "Hi, I'm **Dot**, your tutor for this presentation. I have the full encoder–decoder lesson loaded. Ask me anything — about the slide on screen, a symbol in an equation, or how this connects to what you already know.",
    follow: ["Explain this slide", "What exactly is cross-attention?", "Why divide by the square root of d_k?", "Quiz me"],
  }]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [listening, setListening] = useState(false);
  const idRef = useRef(1);
  const end = useRef<HTMLDivElement>(null);
  const rec = useRef<SR | null>(null);

  useEffect(() => { fetch("/api/tutor").then(r => r.json()).then(setLive).catch(() => setLive({ live: false, model: null })); }, []);
  useEffect(() => { end.current?.scrollIntoView({ behavior: "smooth", block: "end" }); }, [msgs, busy]);

  const ask = useCallback(async (q: string) => {
    const text = q.trim(); if (!text || busy) return;
    setInput("");
    const history = msgs.filter(m => m.id > 0 && !m.quiz).map(m => ({ role: m.role, text: m.text }));
    setMsgs(m => [...m, { id: idRef.current++, role: "user", text }]);
    setBusy(true);
    let answer: Omit<Msg, "id" | "role"> | null = null;
    const offlineIntent = /quiz|another question|test me|check me/i.test(text);
    if (live?.live && !offlineIntent) {
      try {
        const res = await fetch("/api/tutor", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ question: text, history, slide: current.id }) });
        if (res.ok) {
          const d = await res.json();
          answer = { text: normaliseDelimiters(d.text), section: d.section, source: "live", follow: current.ask?.slice(0, 2) };
        }
      } catch { /* fall back below */ }
      if (!answer) {
        const a = localAnswer(text, current);
        answer = { ...a, text: "*Live model unavailable — answering from the lesson notes.*\n\n" + a.text };
      }
    } else {
      await new Promise(r => setTimeout(r, 450 + Math.random() * 300));
      answer = localAnswer(text, current);
    }
    setMsgs(m => [...m, { id: idRef.current++, role: "tutor", ...answer! }]);
    setBusy(false);
  }, [busy, current, live, msgs]);

  const mic = () => {
    const W = window as any; const Ctor = W.SpeechRecognition || W.webkitSpeechRecognition;
    if (!Ctor) return;
    if (listening) { rec.current?.stop(); return; }
    const r: SR = new Ctor(); r.lang = "en-US"; r.interimResults = true;
    r.onresult = (e: any) => setInput(Array.from(e.results).map((x: any) => x[0].transcript).join(""));
    r.onend = () => setListening(false);
    rec.current = r; setListening(true); r.start();
  };
  const hasMic = typeof window !== "undefined" && Boolean((window as any).SpeechRecognition || (window as any).webkitSpeechRecognition);
  const last = msgs[msgs.length - 1];

  return (
    <aside className={"px-tutor" + (open ? " open" : "")} aria-label="Live tutor">
      <header className="px-thead">
        <div className="px-tavatar">D<i className={live?.live ? "on" : ""} /></div>
        <div><b>Dot · your tutor</b>
          <small>{live === null ? "Connecting…" : live.live ? `Live · ${live.model}` : "Offline · answers from the loaded lesson"}</small></div>
        <button className="px-x" onClick={onClose} aria-label="Hide tutor">×</button>
      </header>
      <div className="px-tctx">Watching: <b>{current.title}</b></div>
      <div className="px-tscroll">
        {msgs.map(m => m.role === "user" ? (
          <div key={m.id} className="px-mu">{m.text}</div>
        ) : (
          <div key={m.id} className="px-mt">
            <Rich text={m.text} />
            {m.quiz && <QuizCard quiz={m.quiz} />}
            {m.section && m.section !== current.id && (
              <button className="px-jump" onClick={() => onJump(m.section!)}>Go to slide: {SECTIONS.find(s => s.id === m.section)?.title} ▸</button>
            )}
            {m.source === "live" && <small className="px-src">Live answer, grounded in the lesson</small>}
          </div>
        ))}
        {busy && <div className="px-typing" aria-label="Tutor is thinking"><i /><i /><i /></div>}
        {!busy && last?.role === "tutor" && last.follow && last.follow.length > 0 && (
          <div className="px-chips">{last.follow.map(f => <button key={f} onClick={() => ask(f)}>{f}</button>)}</div>
        )}
        <div ref={end} />
      </div>
      <div className="px-chips px-slidechips">{(current.ask ?? []).map(f => <button key={f} onClick={() => ask(f)}>{f}</button>)}</div>
      <form className="px-composer" onSubmit={e => { e.preventDefault(); ask(input); }}>
        <input value={input} onChange={e => setInput(e.target.value)} placeholder="Ask Dot about this slide…" aria-label="Ask the tutor" />
        {hasMic && <button type="button" className={"px-mic" + (listening ? " on" : "")} onClick={mic} aria-label={listening ? "Stop listening" : "Ask by voice"}>🎙</button>}
        <button type="submit" disabled={!input.trim() || busy}>Ask</button>
      </form>
    </aside>
  );
}

/* ───────────────────────────── page */

export default function Present() {
  const [mode, setMode] = useState<Mode>("slides");
  const [idx, setIdx] = useState(0); // 0 = cover
  const [deep, setDeep] = useState(false);
  const [tutorOpen, setTutorOpen] = useState(true);
  const [toc, setToc] = useState(false);
  const stage = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const m = location.hash.match(/^#slide-(\d+)$/);
    if (m) setIdx(Math.min(TOTAL - 1, Math.max(0, +m[1])));
    else if (location.hash === "#report") setMode("report");
  }, []);
  useEffect(() => {
    history.replaceState(null, "", mode === "report" ? "#report" : `#slide-${idx}`);
    stage.current?.scrollTo({ top: 0 });
  }, [idx, mode]);

  const go = useCallback((d: number) => { setIdx(i => Math.min(TOTAL - 1, Math.max(0, i + d))); setDeep(false); }, []);
  const jump = useCallback((i: number) => { setMode("slides"); setIdx(i); setDeep(false); setToc(false); }, []);
  const jumpId = useCallback((id: string) => { const i = SECTIONS.findIndex(s => s.id === id); if (i >= 0) jump(i + 1); }, [jump]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t.closest("input, textarea, [contenteditable]") || e.metaKey || e.ctrlKey || e.altKey) return;
      if (mode === "slides" && (e.key === "ArrowRight" || e.key === "PageDown")) { e.preventDefault(); go(1); }
      else if (mode === "slides" && (e.key === "ArrowLeft" || e.key === "PageUp")) { e.preventDefault(); go(-1); }
      else if (e.key === "f" || e.key === "F") { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.(); }
      else if (e.key === "t" || e.key === "T") setTutorOpen(o => !o);
      else if (mode === "slides" && (e.key === "d" || e.key === "D")) setDeep(v => !v);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go, mode]);

  const current = SECTIONS[Math.max(0, idx - 1)];

  return (
    <div className={"px-app" + (tutorOpen ? " with-tutor" : "")}>
      <header className="px-top">
        <a className="px-brand" href="/" aria-label="Back to ConnectTheDots AI">
          <svg viewBox="0 0 40 24" width="34" height="20" aria-hidden><path d="M6 18 20 6l14 12" className="bl" /><circle cx="6" cy="18" r="4" className="d1" /><circle cx="20" cy="6" r="4" className="d2" /><circle cx="34" cy="18" r="4" className="d3" /></svg>
          <span>ConnectTheDots AI</span>
        </a>
        <span className="px-badge">Presentation · {TOPIC.title}</span>
        <div className="px-seg" role="tablist" aria-label="View">
          <button role="tab" aria-selected={mode === "slides"} className={mode === "slides" ? "on" : ""} onClick={() => setMode("slides")}>Slides</button>
          <button role="tab" aria-selected={mode === "report"} className={mode === "report" ? "on" : ""} onClick={() => setMode("report")}>Detailed report</button>
        </div>
        <div className="px-actions">
          <button className="px-ghost" onClick={() => setToc(v => !v)} aria-expanded={toc}>Chapters</button>
          {mode === "report" && <button className="px-ghost" onClick={() => window.print()}>Print / PDF</button>}
          <button className="px-ghost" onClick={() => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.()}>Fullscreen</button>
          <button className={"px-ghost" + (tutorOpen ? " on" : "")} onClick={() => setTutorOpen(o => !o)}>{tutorOpen ? "Hide tutor" : "Ask tutor"}</button>
        </div>
      </header>

      {toc && (
        <nav className="px-toc" aria-label="Chapters">
          <button className={idx === 0 && mode === "slides" ? "on" : ""} onClick={() => jump(0)}><b>·</b>Cover</button>
          {SECTIONS.map((s, i) => (
            <button key={s.id} className={idx === i + 1 && mode === "slides" ? "on" : ""} onClick={() => jump(i + 1)}><b>{i + 1}</b>{s.title}</button>
          ))}
        </nav>
      )}

      <main className="px-main">
        <div className="px-stage" ref={stage}>
          {mode === "report" ? <Report onJump={jump} /> : idx === 0 ? <Cover onStart={() => go(1)} /> : <Slide s={current} n={idx} deep={deep} setDeep={setDeep} />}
        </div>
        {mode === "slides" && (
          <footer className="px-nav">
            <button className="px-ghost" onClick={() => go(-1)} disabled={idx === 0}>← Previous</button>
            <div className="px-progress" aria-hidden>{Array.from({ length: TOTAL }, (_, i) => <i key={i} className={i === idx ? "on" : i < idx ? "past" : ""} onClick={() => jump(i)} />)}</div>
            <span className="px-count">{idx} / {TOTAL - 1}</span>
            <button className="px-btn sm" onClick={() => go(1)} disabled={idx === TOTAL - 1}>Next →</button>
          </footer>
        )}
      </main>

      <Tutor current={mode === "slides" && idx > 0 ? current : SECTIONS[0]} onJump={jumpId} open={tutorOpen} onClose={() => setTutorOpen(false)} />
    </div>
  );
}
