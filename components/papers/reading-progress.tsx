"use client";
import { useEffect, useState } from "react";
import { motion, useScroll, useSpring } from "motion/react";

export function ReadingProgress() {
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, { stiffness: 140, damping: 30, mass: 0.3 });
  return <motion.div style={{ scaleX }} className="fixed inset-x-0 top-0 z-[60] h-[3px] origin-left bg-gradient-to-r from-emerald-400 via-indigo-400 to-cyan-400" />;
}

/** Highlights the section currently in view. */
export function Toc({ items }: { items: { id: string; label: string }[] }) {
  const [active, setActive] = useState(items[0]?.id);
  useEffect(() => {
    const els = items.map(i => document.getElementById(i.id)).filter(Boolean) as HTMLElement[];
    const io = new IntersectionObserver(
      entries => {
        const vis = entries.filter(e => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (vis[0]) setActive(vis[0].target.id);
      },
      { rootMargin: "-20% 0px -65% 0px" },
    );
    els.forEach(el => io.observe(el));
    return () => io.disconnect();
  }, [items]);
  return (
    <nav aria-label="On this page" className="space-y-0.5 border-l border-white/10">
      {items.map((it, i) => (
        <a key={it.id} href={`#${it.id}`}
          className={`-ml-px flex items-center gap-2.5 border-l py-1.5 pl-4 text-[13px] transition-colors ${active === it.id ? "border-indigo-400 text-foreground" : "border-transparent text-muted-foreground hover:text-foreground"}`}>
          <span className="font-mono text-[10px] text-muted-foreground/70">{String(i + 1).padStart(2, "0")}</span>{it.label}
        </a>
      ))}
    </nav>
  );
}
