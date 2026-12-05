"use client";
import { useLayoutEffect, useRef } from "react";

/** Shrinks a display equation's font just enough to fit its container (never below 55%), re-fitting on resize. */
export function FitMath({ className, html }: { className: string; html: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const fit = () => {
      el.style.fontSize = "";
      const base = parseFloat(getComputedStyle(el).fontSize);
      const inner = el.querySelector<HTMLElement>(".katex-display > .katex") ?? el;
      const ratio = el.clientWidth / inner.scrollWidth;
      if (ratio < 1) el.style.fontSize = `${Math.max(base * 0.55, base * ratio * 0.95)}px`;
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, [html]);
  return <div ref={ref} className={className} dangerouslySetInnerHTML={{ __html: html }} />;
}
