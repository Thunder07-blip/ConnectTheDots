import type { Metadata } from "next";
import { BookOpen } from "lucide-react";
import { SiteHeader } from "@/components/site/header";
import { PaperGrid, type PaperCard } from "@/components/papers/paper-grid";
import { PAPERS, readingMinutes } from "@/lib/papers";

export const metadata: Metadata = {
  title: "Research papers explained",
  description: "The 20 research papers that built modern AI, from LSTMs to ChatGPT, explained in plain language.",
};

export default function PapersPage() {
  const cards: PaperCard[] = PAPERS.map((p, i) => ({
    slug: p.slug, n: i + 1, nickname: p.nickname, title: p.title, year: p.year, venue: p.venue, category: p.category,
    tldr: p.tldr, minutes: readingMinutes(p), org: p.org,
  }));
  const totalMin = cards.reduce((s, c) => s + c.minutes, 0);
  const span = `${PAPERS[0].year}–${PAPERS[PAPERS.length - 1].year}`;

  return (
    <div className="relative min-h-dvh">
      <div className="pointer-events-none fixed inset-0 -z-10 bg-dots opacity-40 mask-radial" />
      <div className="pointer-events-none absolute -top-32 left-1/2 -z-10 h-96 w-[64rem] -translate-x-1/2 rounded-full bg-gradient-to-r from-emerald-500/10 via-indigo-500/15 to-cyan-500/10 blur-3xl" />
      <SiteHeader />
      <main className="mx-auto max-w-6xl px-6 pb-24 pt-16 sm:pt-20">
        <div className="max-w-3xl">
          <div className="inline-flex items-center gap-2 rounded-full border border-indigo-400/30 bg-indigo-400/10 px-3 py-1 text-xs font-medium text-indigo-200">
            <BookOpen className="size-3.5" /> Research papers explained
          </div>
          <h1 className="mt-6 text-balance text-5xl font-semibold leading-[1.05] tracking-tight sm:text-6xl">
            The 20 papers that <span className="font-display font-normal italic text-gradient">built modern AI</span>.
          </h1>
          <p className="mt-6 max-w-2xl text-pretty text-lg leading-relaxed text-muted-foreground">
            From the memory cells of 1997 to the human feedback behind ChatGPT. Each paper explained in plain language: the problem it
            solved, the idea that cracked it, how it works step by step, the key equation, and where it falls short.
          </p>
          <dl className="mt-8 flex flex-wrap gap-x-10 gap-y-4">
            {[["20", "landmark papers"], [span, "years covered"], [`${totalMin} min`, "of reading"], ["6", "research areas"]].map(([v, l]) => (
              <div key={l}><dt className="sr-only">{l}</dt><dd><span className="text-2xl font-semibold tracking-tight">{v}</span> <span className="text-sm text-muted-foreground">{l}</span></dd></div>
            ))}
          </dl>
        </div>
        <div className="mt-14"><PaperGrid papers={cards} /></div>
      </main>
    </div>
  );
}
