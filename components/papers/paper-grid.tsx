"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ArrowUpRight, Clock, Search } from "lucide-react";
import { CardSpotlight } from "@/components/aceternity/effects";
import { cn } from "@/lib/utils";
import { CATEGORY_STYLE, type Category } from "@/lib/papers/types";

export interface PaperCard {
  slug: string; n: number; nickname: string; title: string; year: number; venue: string; category: Category; tldr: string; minutes: number; org: string;
}

const ALL = "All papers";

export function PaperGrid({ papers }: { papers: PaperCard[] }) {
  const cats = useMemo(() => [ALL, ...Array.from(new Set(papers.map(p => p.category)))], [papers]);
  const [cat, setCat] = useState(ALL);
  const [q, setQ] = useState("");
  const shown = papers.filter(p => (cat === ALL || p.category === cat) &&
    (!q.trim() || `${p.nickname} ${p.title} ${p.tldr} ${p.org}`.toLowerCase().includes(q.trim().toLowerCase())));

  return (
    <div>
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div className="flex flex-wrap gap-2">
          {cats.map(c => (
            <button key={c} onClick={() => setCat(c)}
              className={cn("rounded-full border px-3.5 py-1.5 text-sm transition-all",
                cat === c ? "border-indigo-400/50 bg-indigo-400/15 text-foreground" : "border-white/10 bg-white/[0.02] text-muted-foreground hover:border-white/20 hover:text-foreground")}>
              {c}
            </button>
          ))}
        </div>
        <label className="relative block md:w-72">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <input value={q} onChange={e => setQ(e.target.value)} placeholder="Search papers…" aria-label="Search papers"
            className="h-10 w-full rounded-full border border-white/10 bg-white/[0.03] pl-10 pr-4 text-sm outline-none transition-colors placeholder:text-muted-foreground focus:border-indigo-400/50" />
        </label>
      </div>

      <motion.div layout className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <AnimatePresence mode="popLayout">
          {shown.map(p => (
            <motion.div key={p.slug} layout initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: 0.97 }} transition={{ duration: 0.25 }}>
              <Link href={`/papers/${p.slug}`} className="group block h-full rounded-2xl focus-visible:outline-2 focus-visible:outline-indigo-400">
                <CardSpotlight color={CATEGORY_STYLE[p.category].glow} className="flex h-full flex-col p-6 transition-colors group-hover:border-white/20">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs text-muted-foreground">{String(p.n).padStart(2, "0")} / 20</span>
                    <span className={cn("rounded-full border px-2.5 py-0.5 text-[11px] font-medium", CATEGORY_STYLE[p.category].chip)}>{p.category}</span>
                  </div>
                  <div className="mt-6 font-display text-[2.1rem] italic leading-none tracking-tight">{p.nickname}</div>
                  <div className="mt-2 line-clamp-2 text-sm font-medium text-zinc-300">{p.title}</div>
                  <p className="mt-4 line-clamp-4 flex-1 text-[14px] leading-relaxed text-muted-foreground">{p.tldr}</p>
                  <div className="mt-6 flex items-center justify-between border-t border-white/[0.06] pt-4 text-xs text-muted-foreground">
                    <span>{p.year} · {p.venue}</span>
                    <span className="flex items-center gap-3">
                      <span className="flex items-center gap-1"><Clock className="size-3" />{p.minutes} min</span>
                      <ArrowUpRight className="size-4 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-foreground" />
                    </span>
                  </div>
                </CardSpotlight>
              </Link>
            </motion.div>
          ))}
        </AnimatePresence>
      </motion.div>
      {shown.length === 0 && <p className="mt-16 text-center text-muted-foreground">No papers match “{q}”.</p>}
    </div>
  );
}
