"use client";
/**
 * ConnectTheDots AI — landing page.
 * Drop-in replacement for app/page.tsx. Keeps ./Demo, ./data and globals.css untouched.
 * Uses the same design tokens (--ind, --ink, --line…) and fonts (--display, --body) as the demo.
 */
import { useEffect, useState } from "react";
import Demo from "./Demo";

type Phase = "landing" | "leaving" | "demo";

const PROBLEMS = [
  { t: "Knowledge is fragmented", d: "Students know individual ML concepts but can’t see how they connect, so advanced topics like attention feel like a leap." },
  { t: "Courses ignore what you know", d: "Fixed syllabi repeat what you’ve mastered and skip what you’re missing. Everyone walks the same path." },
  { t: "Chatbots don’t verify you", d: "General AI explains well, but it takes your word for what you understand and can’t track your progress or misconceptions." },
];
const LAYERS = [
  { t: "Learner intelligence", d: "A persistent profile that separates what a student claims to know from what they have demonstrated.", c: "var(--green)" },
  { t: "Subject intelligence", d: "A curated ML/DL concept graph with prerequisites, references and review dates. It decides what must be learned.", c: "var(--ind)" },
  { t: "Teaching intelligence", d: "Generative AI that explains each missing concept through one the learner already holds, at the depth they choose.", c: "var(--amber)" },
];
const STEPS = [
  ["Profile", "Learner shares background, goal and preferred depth."],
  ["Assess", "Short questions verify claimed knowledge and surface misconceptions."],
  ["Map", "Their profile is compared with the target’s prerequisite graph."],
  ["Plan", "Missing connections become an ordered, personal learning path."],
  ["Teach", "Progressive lessons: intuition, mechanism, math, code, research."],
  ["Evaluate", "Checks and teach-back update the profile for the next session."],
];
const COMPARE = [
  ["Knows the current question", "Maintains a verified knowledge profile"],
  ["Explains what you ask", "Finds the prerequisites you’re missing"],
  ["Generic explanations", "Connects every lesson to something you know"],
  ["Gives answers", "Builds a path, tests it, adapts it"],
  ["Remembers the chat", "Remembers what you understand"],
];
const STACK = ["Gemini API", "Google AI Studio", "Search grounding", "Firebase Auth", "Cloud Firestore", "Cloud Run", "Next.js", "FastAPI"];

function Hero() {
  const known = [["Tokens", 60], ["Embeddings", 140], ["Vector spaces", 220], ["Next-token prediction", 300]] as const;
  const gaps = [["Positional information", 100], ["Query, Key, Value", 190], ["Softmax", 280]] as const;
  return (
    <figure className="lp-map" aria-label="Diagram: known concepts connect through missing concepts to the goal, Transformers">
      <svg viewBox="0 0 540 360" role="img">
        {known.flatMap(([, ky]) => gaps.map(([, gy]) => (
          <path key={ky + "-" + gy} className="lp-edge lp-e1" d={`M 40 ${ky} C 150 ${ky}, 150 ${gy}, 270 ${gy}`} />
        )))}
        {gaps.map(([, gy]) => <path key={gy} className="lp-edge lp-e2" d={`M 270 ${gy} C 370 ${gy}, 380 180, 470 180`} />)}
        {known.map(([n, y]) => (<g key={n}><circle cx="40" cy={y} r="8" fill="#c9f0df" stroke="var(--green)" strokeWidth="3" /><text x="56" y={y + 5} className="lp-t">{n}</text></g>))}
        {gaps.map(([n, y]) => (<g key={n}><circle cx="270" cy={y} r="8" fill="#fdebc8" stroke="var(--amber)" strokeWidth="3" /><text x="286" y={y + 5} className="lp-t">{n}</text></g>))}
        <circle cx="470" cy="180" r="15" fill="var(--ind)" className="lp-pulse" />
        <circle cx="470" cy="180" r="7" fill="#fff" />
        <text x="470" y="218" textAnchor="middle" className="lp-t lp-goal">Transformers</text>
      </svg>
      <figcaption className="lp-legend">
        <span><i style={{ background: "#c9f0df", borderColor: "var(--green)" }} />What you know</span>
        <span><i style={{ background: "#fdebc8", borderColor: "var(--amber)" }} />Missing connections</span>
        <span><i style={{ background: "var(--ind)", borderColor: "var(--ind)" }} />Your goal</span>
      </figcaption>
    </figure>
  );
}

export default function Page() {
  const [phase, setPhase] = useState<Phase>("landing");
  const start = () => {
    setPhase("leaving");
    setTimeout(() => { window.scrollTo(0, 0); setPhase("demo"); }, 520);
  };
  const back = () => { setPhase("landing"); };
  useEffect(() => { if (phase === "landing") window.scrollTo(0, 0); }, [phase]);

  if (phase === "demo") return (
    <div className="lp-fade">
      <style>{CSS}</style>
      <button className="lp-back" onClick={back} aria-label="Back to overview">← Overview</button>
      <Demo />
    </div>
  );

  return (
    <div className={"lp" + (phase === "leaving" ? " lp-out" : "")}>
      <style>{CSS}</style>
      <header className="lp-nav">
        <a className="lp-brand" href="#top" aria-label="ConnectTheDots AI">
          <svg viewBox="0 0 40 24" width="36" height="22" aria-hidden><path d="M6 18 20 6l14 12" className="bl" /><circle cx="6" cy="18" r="4" className="d1" /><circle cx="20" cy="6" r="4" className="d2" /><circle cx="34" cy="18" r="4" className="d3" /></svg>
          <span>ConnectTheDots AI</span>
        </a>
        <nav className="lp-links" aria-label="Sections">
          <a href="#problem">Problem</a><a href="#idea">Idea</a><a href="#how">How it works</a><a href="#impact">Impact</a><a href="/present">Presentation</a>
        </nav>
        <button className="lp-btn lp-sm" onClick={start}>Try the demo</button>
      </header>

      <main id="top">
        <section className="lp-hero">
          <div className="lp-copy">
            <p className="lp-pill">A personalized AI teacher for Machine Learning and Deep Learning</p>
            <h1>Don’t start from the beginning. Start from what you already understand.</h1>
            <p className="lp-lead">ConnectTheDots AI verifies what a student really knows, finds the missing links to a target concept like Transformers, and teaches across that gap, one familiar idea at a time.</p>
            <div className="lp-cta">
              <button className="lp-btn" onClick={start}>See it in action</button>
              <a className="lp-btn lp-ghost" href="#how">How it works</a>
            </div>
            <p className="lp-fine">Two-minute interactive walkthrough. No sign-up.</p>
          </div>
          <Hero />
        </section>

        <section id="problem" className="lp-sec">
          <h2>Advanced AI is hard to learn alone, and today’s tools don’t help enough</h2>
          <p className="lp-sub">Millions of engineering students in India can reach the internet, but not specialist teachers who know where they’re stuck.</p>
          <div className="lp-grid3">
            {PROBLEMS.map(p => (<article key={p.t} className="lp-card"><h3>{p.t}</h3><p>{p.d}</p></article>))}
          </div>
        </section>

        <section id="idea" className="lp-sec">
          <div className="lp-quote">
            <p>Start with what the student knows. Identify what they need to understand. Build the conceptual connections in between.</p>
          </div>
          <h2>One idea, three layers working together</h2>
          <p className="lp-sub">The knowledge base decides what must be learned. The learner profile decides what is already understood. The AI decides how to explain the difference.</p>
          <div className="lp-grid3">
            {LAYERS.map(l => (<article key={l.t} className="lp-card lp-layer" style={{ borderTopColor: l.c }}><h3>{l.t}</h3><p>{l.d}</p></article>))}
          </div>
        </section>

        <section id="how" className="lp-sec">
          <h2>How a learning session works</h2>
          <p className="lp-sub">Every session improves the system’s understanding of the student, so the next lesson starts further ahead.</p>
          <ol className="lp-steps">
            {STEPS.map(([t, d], i) => (<li key={t}><span className="lp-num">{i + 1}</span><div><h3>{t}</h3><p>{d}</p></div></li>))}
          </ol>
        </section>

        <section className="lp-sec lp-split">
          <div>
            <h2>Every lesson says what connects, and where the connection stops</h2>
            <p className="lp-sub">Analogies help until they mislead. Each lesson ties the new concept to something the learner has verified, then names the point where that comparison breaks down.</p>
            <button className="lp-btn" onClick={start}>Open the live example</button>
          </div>
          <div className="lp-demo" aria-label="Preview of a lesson card">
            <div className="lp-chat">Why does attention need Query, Key and Value?</div>
            <div className="lp-bridge">
              <span className="lp-node lp-known">Embeddings</span><span className="lp-node lp-known">Linear layers</span>
              <svg viewBox="0 0 80 24" className="lp-arrow" aria-hidden><path d="M2 12h66m0 0-8-7m8 7-8 7" /></svg>
              <span className="lp-node lp-target">Query, Key, Value</span>
            </div>
            <p className="lp-limit"><b>Where the connection stops.</b> The library analogy ends at lookup. A Transformer returns a weighted blend of every Value, not one book.</p>
            <div className="lp-check"><b>Knowledge check</b><span>Which statement is correct?</span></div>
          </div>
        </section>

        <section className="lp-sec">
          <h2>More than a chatbot</h2>
          <div className="lp-table" role="table">
            <div className="lp-tr lp-th" role="row"><span role="columnheader">Ordinary AI tutor</span><span role="columnheader">ConnectTheDots AI</span></div>
            {COMPARE.map(([a, b]) => (<div className="lp-tr" role="row" key={a}><span role="cell">{a}</span><span role="cell">{b}</span></div>))}
          </div>
        </section>

        <section id="impact" className="lp-sec">
          <h2>What we are building first, and how we will know it works</h2>
          <div className="lp-grid3">
            <article className="lp-card"><h3>MVP scope</h3><p>One complete journey for undergraduates who know basic ML: Backpropagation, CNNs and Transformers, on a curated graph of about 40 concepts.</p></article>
            <article className="lp-card"><h3>Proof of learning</h3><p>A pilot with 10–20 students comparing a generic LLM explanation against a personalized path, using the same post-lesson assessment.</p></article>
            <article className="lp-card"><h3>Impact</h3><p>Advanced AI education on any smartphone, without needing a premier institution. Multilingual teaching and other disciplines come next.</p></article>
          </div>
          <div className="lp-stack" aria-label="Planned technology">
            <span className="lp-stacklabel">Designed on Google’s AI stack</span>
            {STACK.map(s => <span key={s} className="lp-chip">{s}</span>)}
          </div>
        </section>

        <section className="lp-final">
          <h2>See the dots connect</h2>
          <p>Ask the tutor about Transformers, answer a knowledge check, and watch the learner map update. The demo runs on scripted examples, so you can explore freely.</p>
          <button className="lp-btn lp-light" onClick={start}>Launch the demo</button>
        </section>
      </main>
      <footer className="lp-foot">ConnectTheDots AI. Learn anything by connecting what you already know.</footer>
    </div>
  );
}

const CSS = `
.lp{max-width:1180px;margin:0 auto;padding:0 24px;transition:opacity .5s ease,transform .5s ease}
.lp-out{opacity:0;transform:scale(.985)}
.lp-fade{animation:lpin .5s ease both}
@keyframes lpin{from{opacity:0}to{opacity:1}}
.lp h1,.lp h2,.lp h3{font-family:var(--display),system-ui,sans-serif;letter-spacing:-.02em;margin:0;color:var(--ink,#14213d)}
.lp a{color:inherit;text-decoration:none}
.lp-nav{position:sticky;top:0;z-index:5;display:flex;align-items:center;justify-content:space-between;gap:16px;padding:14px 0;background:rgba(238,242,248,.88);backdrop-filter:blur(10px)}
.lp-brand{display:flex;gap:10px;align-items:center;font-family:var(--display);font-weight:700;font-size:18px}
.lp-links{display:flex;gap:26px;font-size:14px;color:var(--mute,#5b6b87)}
.lp-links a:hover{color:var(--ind,#3b4cca)}
.lp-btn{display:inline-block;background:var(--ind,#3b4cca);color:#fff;border:1.5px solid var(--ind,#3b4cca);border-radius:12px;padding:12px 24px;font:600 15px var(--body),system-ui,sans-serif;cursor:pointer;transition:background .2s,color .2s,transform .2s}
.lp-btn:hover{background:#2f3eb0}
.lp-btn:focus-visible,.lp a:focus-visible{outline:2px solid var(--ind,#3b4cca);outline-offset:3px}
.lp-sm{padding:8px 18px;font-size:14px}
.lp-ghost{background:#fff;color:var(--ind,#3b4cca)}.lp-ghost:hover{background:var(--ind2,#e6e9ff)}
.lp-light{background:#fff;color:var(--ind,#3b4cca);border-color:#fff}.lp-light:hover{background:var(--ind2,#e6e9ff)}
.lp-hero{display:grid;grid-template-columns:1.05fr 1fr;gap:40px;align-items:center;padding:56px 0 72px}
.lp-pill{display:inline-block;margin:0 0 20px;font-size:13px;color:var(--ind);background:var(--ind2);padding:5px 14px;border-radius:99px}
.lp-hero h1{font-size:clamp(34px,4.6vw,56px);line-height:1.06}
.lp-lead{font-size:18px;line-height:1.65;color:var(--mute);margin:22px 0 28px;max-width:540px}
.lp-cta{display:flex;gap:12px;flex-wrap:wrap}
.lp-fine{font-size:13px;color:var(--mute);margin:14px 0 0}
.lp-map{margin:0;background:var(--panel,#fff);border:1px solid var(--line,#d6deec);border-radius:22px;padding:18px 14px 14px}
.lp-map svg{width:100%;height:auto;display:block}
.lp-t{font:500 13.5px var(--body),system-ui,sans-serif;fill:var(--ink,#14213d)}
.lp-goal{font-weight:600;fill:var(--ind)}
.lp-edge{fill:none;stroke-width:1.5;stroke-dasharray:5 6;animation:lpflow 2.4s linear infinite}
.lp-e1{stroke:#aab7d4;opacity:.7}.lp-e2{stroke:var(--ind);opacity:.55;animation-duration:1.6s}
@keyframes lpflow{to{stroke-dashoffset:-22}}
.lp-pulse{animation:lppulse 2.4s ease-in-out infinite;transform-origin:470px 180px}
@keyframes lppulse{0%,100%{transform:scale(1)}50%{transform:scale(1.18)}}
.lp-legend{display:flex;gap:18px;flex-wrap:wrap;justify-content:center;font-size:12.5px;color:var(--mute);padding-top:6px}
.lp-legend i{display:inline-block;width:11px;height:11px;border-radius:50%;border:2.5px solid;margin-right:6px;vertical-align:-1px}
.lp-sec{padding:64px 0;border-top:1px dashed var(--line,#d6deec)}
.lp-sec h2{font-size:clamp(26px,3.2vw,38px);line-height:1.15;max-width:760px}
.lp-sub{font-size:17px;color:var(--mute);max-width:680px;margin:14px 0 32px}
.lp-grid3{display:grid;grid-template-columns:repeat(3,1fr);gap:18px;margin-top:28px}
.lp-sub+.lp-grid3{margin-top:0}
.lp-card{background:var(--panel,#fff);border:1px solid var(--line);border-radius:16px;padding:24px}
.lp-card h3{font-size:19px;margin-bottom:8px}.lp-card p{margin:0;color:var(--mute);font-size:15px}
.lp-layer{border-top:4px solid}
.lp-quote{background:var(--ink,#14213d);border-radius:20px;padding:40px 44px;margin-bottom:56px}
.lp-quote p{margin:0;font-family:var(--display);font-size:clamp(22px,2.8vw,32px);line-height:1.3;color:#fff;letter-spacing:-.01em;max-width:860px}
.lp-steps{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(3,1fr);gap:18px}
.lp-steps li{display:flex;gap:14px;background:var(--panel);border:1px solid var(--line);border-radius:16px;padding:20px}
.lp-num{flex:none;width:30px;height:30px;border-radius:50%;background:var(--ind2);color:var(--ind);display:grid;place-items:center;font-weight:600;font-size:14px}
.lp-steps h3{font-size:17px;margin-bottom:4px}.lp-steps p{margin:0;color:var(--mute);font-size:14.5px}
.lp-split{display:grid;grid-template-columns:1fr 1fr;gap:40px;align-items:center}
.lp-split .lp-sub{margin-bottom:24px}
.lp-demo{background:var(--panel);border:1px solid var(--line);border-radius:20px;padding:22px;display:flex;flex-direction:column;gap:14px}
.lp-chat{align-self:flex-end;background:var(--ink);color:#fff;padding:9px 16px;border-radius:16px 16px 4px 16px;font-size:14.5px;max-width:85%}
.lp-bridge{display:flex;align-items:center;gap:10px;flex-wrap:wrap;background:#f7f9fd;border:1px solid var(--line);border-radius:14px;padding:14px 16px}
.lp-node{padding:5px 12px;border-radius:99px;font-size:13.5px;font-weight:500;border:1.5px solid}
.lp-known{background:#c9f0df;border-color:var(--green);color:#0d5c3d}
.lp-target{background:var(--ind);border-color:var(--ind);color:#fff}
.lp-arrow{width:44px;height:20px;fill:none;stroke:var(--ind);stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
.lp-limit{margin:0;font-size:14px;color:var(--mute);border-left:3px solid var(--amber);padding-left:12px}
.lp-limit b{color:var(--amber)}
.lp-check{display:flex;flex-direction:column;gap:2px;background:#f7f9fd;border:1px solid var(--line);border-radius:14px;padding:12px 16px;font-size:14px}
.lp-check b{font-family:var(--display);color:var(--ind);font-size:13.5px}.lp-check span{color:var(--mute)}
.lp-table{margin-top:28px;background:var(--panel);border:1px solid var(--line);border-radius:16px;overflow:hidden}
.lp-tr{display:grid;grid-template-columns:1fr 1fr;border-top:1px solid var(--line)}
.lp-tr span{padding:14px 22px;font-size:15px;color:var(--mute)}
.lp-tr span+span{color:var(--ink);font-weight:500;background:#f4f6ff;border-left:1px solid var(--line)}
.lp-th{border-top:0}.lp-th span{font-family:var(--display);font-weight:600;font-size:15px;color:var(--ink)}
.lp-th span+span{color:var(--ind)}
.lp-stack{display:flex;flex-wrap:wrap;align-items:center;gap:10px;margin-top:36px}
.lp-stacklabel{font-size:14px;color:var(--mute);margin-right:6px}
.lp-chip{background:var(--panel);border:1px solid var(--line);border-radius:99px;padding:5px 14px;font-size:13.5px}
.lp-final{background:var(--ind);border-radius:24px;padding:64px 32px;text-align:center;margin:24px 0 40px;color:#fff}
.lp-final h2{color:#fff;font-size:clamp(28px,3.6vw,42px)}
.lp-final p{max-width:560px;margin:16px auto 28px;font-size:17px;opacity:.9}
.lp-foot{text-align:center;color:var(--mute);font-size:13px;padding:0 0 32px}
.lp-back{position:fixed;top:0;left:50%;transform:translateX(-50%);z-index:20;background:var(--ink,#14213d);color:#fff;border:0;border-radius:0 0 10px 10px;padding:3px 16px 4px;font:500 12px var(--body),system-ui,sans-serif;cursor:pointer}
.lp-back:hover{background:var(--ind,#3b4cca)}
.lp-back:focus-visible{outline:2px solid var(--ind);outline-offset:2px}
@media(max-width:900px){
  .lp{padding:0 16px}.lp-links{display:none}
  .lp-hero,.lp-split{grid-template-columns:1fr}.lp-hero{padding:32px 0 48px}
  .lp-grid3,.lp-steps{grid-template-columns:1fr}.lp-sec{padding:48px 0}
  .lp-quote{padding:28px 24px}.lp-tr span{padding:12px 14px;font-size:14px}
}
@media(prefers-reduced-motion:reduce){.lp-edge,.lp-pulse,.lp-fade{animation:none!important}.lp,.lp-btn{transition:none!important}}
`;
