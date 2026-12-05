"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import katex from "katex";
import "katex/dist/katex.min.css";
import type { VisualBlock } from "../schema";

type B = Extract<VisualBlock, { t: "equation" }>;

/**
 * KaTeX equation with step-synced term highlighting.
 * The LaTeX wraps terms as \htmlClass{t-q}{Q}; each step names which `t-*` classes to light up.
 * Only \htmlClass is trusted (validate.ts also rejects other html/url commands).
 */
export default function Equation({ b }: { b: B }) {
  const [step, setStep] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  const html = useMemo(
    () => katex.renderToString(b.latex, { displayMode: true, throwOnError: false, trust: ctx => ctx.command === "\\htmlClass", strict: "ignore" }),
    [b.latex],
  );

  useEffect(() => {
    const root = box.current; if (!root) return;
    root.querySelectorAll(".lv-on").forEach(el => el.classList.remove("lv-on"));
    for (const cls of b.steps[step]?.highlight ?? []) root.querySelectorAll("." + cls).forEach(el => el.classList.add("lv-on"));
  }, [step, html, b.steps]);

  return (
    <figure className="lv-fig" aria-label={b.alt}>
      <div ref={box} className="lv-eq" dangerouslySetInnerHTML={{ __html: html }} />
      <ol className="lv-steps">
        {b.steps.map((s, i) => (
          <li key={i}>
            <button className={"lv-step" + (i === step ? " on" : "")} onClick={() => setStep(i)} aria-current={i === step}>
              <b>{i + 1}</b><span>{s.caption}</span>
            </button>
          </li>
        ))}
      </ol>
    </figure>
  );
}
