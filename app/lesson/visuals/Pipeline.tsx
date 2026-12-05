"use client";
import { useState } from "react";
import type { VisualBlock } from "../schema";

type B = Extract<VisualBlock, { t: "pipeline" }>;

/** Step-by-step "what happens to the data" (text → tokens → ids → vectors ...). One data-driven template. */
export default function Pipeline({ b }: { b: B }) {
  const [i, setI] = useState(0);
  const s = b.steps[i];
  return (
    <figure className="lv-fig" aria-label={b.alt}>
      <ol className="lv-rail" aria-label="Pipeline steps">
        {b.steps.map((st, k) => (
          <li key={k} className={k < i ? "past" : k === i ? "on" : ""}>
            <button onClick={() => setI(k)} aria-current={k === i}><b>{k + 1}</b><span>{st.title}</span></button>
          </li>
        ))}
      </ol>
      <div className="lv-stage" key={i}>
        <p>{s.text}</p>
        {s.items && <div className="lv-items">{s.items.map((it, k) => <span key={k} className="lv-item" style={{ animationDelay: `${k * 60}ms` }}>{it}</span>)}</div>}
      </div>
      <div className="lv-nav">
        <button className="ghost" onClick={() => setI(Math.max(0, i - 1))} disabled={i === 0}>Back</button>
        <button className="ghost" onClick={() => setI(Math.min(b.steps.length - 1, i + 1))} disabled={i === b.steps.length - 1}>Next</button>
      </div>
    </figure>
  );
}
