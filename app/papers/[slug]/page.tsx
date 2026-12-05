import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { ArrowLeft, ArrowRight, ArrowUpRight, CircleAlert, Clock, Lightbulb, OctagonMinus, Sigma } from "lucide-react";
import "katex/dist/katex.min.css";
import { SiteHeader } from "@/components/site/header";
import { DisplayMath, Rich } from "@/components/papers/rich";
import { ReadingProgress, Toc } from "@/components/papers/reading-progress";
import { CATEGORY_STYLE, MATH, PAPERS, paperBySlug, paperIndex, readingMinutes } from "@/lib/papers";
import { cn } from "@/lib/utils";

export const dynamicParams = false;
export function generateStaticParams() {
  return PAPERS.map(p => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const p = paperBySlug((await params).slug);
  return p ? { title: `${p.nickname} explained`, description: p.tldr } : {};
}

const SECTIONS = [
  { id: "why", label: "Why it matters" },
  { id: "problem", label: "The problem" },
  { id: "idea", label: "The big idea" },
  { id: "how", label: "How it works" },
  { id: "equation", label: "The key equation" },
  { id: "maths", label: "The maths, step by step" },
  { id: "results", label: "What it achieved" },
  { id: "analogy", label: "An analogy" },
  { id: "legacy", label: "Why it still matters" },
  { id: "limits", label: "Limitations" },
];

function Section({ id, n, title, children }: { id: string; n: number; title: string; children: ReactNode }) {
  return (
    <section id={id} className="scroll-mt-24 pt-14 first:pt-0">
      <div className="mb-5 flex items-baseline gap-4">
        <span className="font-mono text-xs tracking-widest text-indigo-300">{String(n).padStart(2, "0")}</span>
        <h2 className="text-[1.65rem] font-semibold tracking-tight sm:text-3xl">{title}</h2>
      </div>
      {children}
    </section>
  );
}

function Prose({ paras, drop = false }: { paras: string[]; drop?: boolean }) {
  return (
    <div className="space-y-6">
      {paras.map((t, i) => (
        <p key={i} className={cn("text-pretty text-[17.5px] leading-[1.85] text-zinc-300",
          drop && i === 0 && "first-letter:float-left first-letter:mr-3 first-letter:mt-1.5 first-letter:font-display first-letter:text-[4.2rem] first-letter:leading-[0.8] first-letter:text-indigo-300")}>
          <Rich text={t} />
        </p>
      ))}
    </div>
  );
}

export default async function PaperPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const p = paperBySlug(slug);
  if (!p) notFound();
  const i = paperIndex(slug);
  const prev = PAPERS[i - 1], next = PAPERS[i + 1];
  const related = p.related.map(paperBySlug).filter(Boolean) as typeof PAPERS;
  const style = CATEGORY_STYLE[p.category];

  return (
    <div className="relative min-h-dvh">
      <ReadingProgress />
      <div className="pointer-events-none absolute -top-40 left-1/2 -z-10 h-[30rem] w-[70rem] -translate-x-1/2 rounded-full blur-3xl" style={{ background: `radial-gradient(closest-side, ${style.glow}, transparent)` }} />
      <div className="pointer-events-none fixed inset-0 -z-20 bg-dots opacity-30 mask-radial" />
      <SiteHeader />

      <main className="mx-auto max-w-6xl px-6 pb-24">
        {/* Masthead */}
        <header className="mx-auto max-w-3xl pt-12 text-center sm:pt-16">
          <Link href="/papers" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground">
            <ArrowLeft className="size-4" /> All 20 papers
          </Link>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-2 text-xs">
            <span className="font-mono text-muted-foreground">Paper {String(i + 1).padStart(2, "0")} of 20</span>
            <span className="text-muted-foreground/40">·</span>
            <span className={cn("rounded-full border px-2.5 py-0.5 font-medium", style.chip)}>{p.category}</span>
            <span className="text-muted-foreground/40">·</span>
            <span className="text-muted-foreground">{p.year} · {p.venue}</span>
          </div>
          <h1 className="mt-6 font-display text-6xl italic leading-[0.95] tracking-tight text-gradient sm:text-7xl">{p.nickname}</h1>
          <p className="mx-auto mt-5 max-w-2xl text-balance text-xl font-medium leading-snug text-zinc-200 sm:text-2xl">{p.title}</p>
          <p className="mx-auto mt-4 max-w-2xl text-sm leading-relaxed text-muted-foreground">{p.authors}</p>
          <p className="mt-1 text-sm text-muted-foreground/80">{p.org}</p>
          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <a href={p.url} target="_blank" rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-full bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90">
              Read the original paper <ArrowUpRight className="size-4" />
            </a>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 px-3.5 py-2 text-sm text-muted-foreground"><Clock className="size-4" /> {readingMinutes(p)} min read</span>
          </div>
        </header>

        {/* TL;DR + numbers */}
        <div className="mx-auto mt-14 max-w-4xl">
          <div className="relative overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-br from-indigo-400/[0.09] via-transparent to-emerald-400/[0.07] p-7 sm:p-9">
            <div className="text-[11px] font-semibold uppercase tracking-[0.2em] text-indigo-300">In one sentence</div>
            <p className="mt-3 text-balance font-display text-2xl leading-snug text-foreground sm:text-[1.9rem]">“{p.tldr}”</p>
          </div>
          <dl className="mt-4 grid gap-4 sm:grid-cols-3">
            {p.numbers.map(nm => (
              <div key={nm.label} className="rounded-2xl border border-white/10 bg-white/[0.02] p-5">
                <dd className="text-3xl font-semibold tracking-tight">{nm.value}</dd>
                <dt className="mt-1 text-sm text-muted-foreground">{nm.label}</dt>
              </div>
            ))}
          </dl>
        </div>

        {/* Body */}
        <div className="mx-auto mt-16 grid max-w-5xl gap-12 lg:grid-cols-[200px_minmax(0,1fr)]">
          <aside className="hidden lg:block">
            <div className="sticky top-24"><div className="mb-3 text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">On this page</div><Toc items={SECTIONS} /></div>
          </aside>

          <article className="min-w-0 max-w-[70ch]">
            <Section id="why" n={1} title="Why it matters"><Prose paras={p.hook} drop /></Section>
            <Section id="problem" n={2} title="The problem"><Prose paras={p.problem} /></Section>
            <Section id="idea" n={3} title="The big idea"><Prose paras={p.idea} /></Section>

            <Section id="how" n={4} title="How it works">
              <ol className="relative space-y-6 border-l border-white/10 pl-8">
                {p.steps.map((s, k) => (
                  <li key={k} className="relative">
                    <span className="absolute -left-[46px] flex size-7 items-center justify-center rounded-full border border-indigo-400/40 bg-background font-mono text-xs text-indigo-200">{k + 1}</span>
                    <div className="text-[17px] font-semibold text-foreground">{s.title}</div>
                    <p className="mt-1.5 text-[16.5px] leading-[1.8] text-zinc-300"><Rich text={s.text} /></p>
                  </li>
                ))}
              </ol>
            </Section>

            <Section id="equation" n={5} title="The key equation">
              <figure className="rounded-3xl border border-white/10 bg-white/[0.025] p-6 sm:p-8">
                <div className="mb-2 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground"><Sigma className="size-3.5" /> In symbols</div>
                <DisplayMath tex={p.equation.tex} />
                <figcaption className="mt-3 border-t border-white/[0.06] pt-4 text-[15.5px] leading-[1.75] text-muted-foreground"><Rich text={p.equation.caption} /></figcaption>
              </figure>
            </Section>

            <Section id="maths" n={6} title="The maths, step by step">
              <p className="mb-8 text-[16.5px] leading-[1.8] text-muted-foreground">A guided walk through the equations behind the idea. Every symbol is explained in plain words; no prior derivations needed.</p>
              <ol className="space-y-6">
                {(MATH[p.slug] ?? []).map((m, k) => (
                  <li key={k} className="overflow-hidden rounded-3xl border border-white/10 bg-white/[0.02]">
                    <div className="flex items-center gap-3 border-b border-white/[0.06] px-6 py-4">
                      <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-indigo-400/15 font-mono text-xs text-indigo-200">{k + 1}</span>
                      <h3 className="text-[17px] font-semibold tracking-tight">{m.label}</h3>
                    </div>
                    <div className="bg-gradient-to-b from-indigo-400/[0.04] to-transparent px-6 py-3"><DisplayMath tex={m.tex} /></div>
                    <p className="px-6 pb-6 pt-2 text-[16.5px] leading-[1.85] text-zinc-300"><Rich text={m.text} /></p>
                  </li>
                ))}
              </ol>
            </Section>

            <Section id="results" n={7} title="What it achieved"><Prose paras={p.results} /></Section>

            <Section id="analogy" n={8} title="An analogy">
              <div className="overflow-hidden rounded-3xl border border-white/10">
                <div className="flex gap-4 bg-emerald-400/[0.06] p-6 sm:p-7">
                  <Lightbulb className="mt-1 size-5 shrink-0 text-emerald-300" />
                  <p className="text-[17px] leading-[1.8] text-zinc-200"><Rich text={p.analogy.text} /></p>
                </div>
                <div className="flex gap-4 border-t border-amber-300/20 bg-amber-300/[0.06] p-6 sm:p-7">
                  <OctagonMinus className="mt-1 size-5 shrink-0 text-amber-300" />
                  <p className="text-[16px] leading-[1.8] text-amber-50/90"><b className="text-amber-200">Where the analogy breaks.</b> <Rich text={p.analogy.breaks} /></p>
                </div>
              </div>
            </Section>

            <Section id="legacy" n={9} title="Why it still matters"><Prose paras={p.legacy} /></Section>

            <Section id="limits" n={10} title="Limitations">
              <ul className="space-y-4">
                {p.limits.map((l, k) => (
                  <li key={k} className="flex gap-3.5 rounded-2xl border border-white/10 bg-white/[0.02] p-5 text-[16px] leading-[1.75] text-zinc-300">
                    <CircleAlert className="mt-1 size-4 shrink-0 text-rose-300" /><span><Rich text={l} /></span>
                  </li>
                ))}
              </ul>
            </Section>

            {/* Related */}
            <div className="mt-16 border-t border-white/[0.06] pt-10">
              <div className="mb-4 text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">Read next</div>
              <div className="grid gap-3 sm:grid-cols-3">
                {related.map(r => (
                  <Link key={r.slug} href={`/papers/${r.slug}`} className="group rounded-2xl border border-white/10 bg-white/[0.02] p-4 transition-colors hover:border-white/20">
                    <div className="text-xs text-muted-foreground">{r.year}</div>
                    <div className="mt-1 font-display text-xl italic leading-tight">{r.nickname}</div>
                    <div className="mt-2 flex items-center gap-1 text-xs text-muted-foreground group-hover:text-foreground">Read <ArrowRight className="size-3" /></div>
                  </Link>
                ))}
              </div>
            </div>
          </article>
        </div>

        {/* Prev / next */}
        <nav className="mx-auto mt-16 grid max-w-5xl gap-4 sm:grid-cols-2" aria-label="More papers">
          {prev ? (
            <Link href={`/papers/${prev.slug}`} className="group rounded-2xl border border-white/10 bg-white/[0.02] p-5 transition-colors hover:border-white/20">
              <div className="flex items-center gap-1.5 text-xs text-muted-foreground"><ArrowLeft className="size-3.5 transition-transform group-hover:-translate-x-0.5" /> Previous · {prev.year}</div>
              <div className="mt-2 font-display text-2xl italic">{prev.nickname}</div>
            </Link>
          ) : <span />}
          {next && (
            <Link href={`/papers/${next.slug}`} className="group rounded-2xl border border-white/10 bg-white/[0.02] p-5 text-right transition-colors hover:border-white/20">
              <div className="flex items-center justify-end gap-1.5 text-xs text-muted-foreground">Next · {next.year} <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" /></div>
              <div className="mt-2 font-display text-2xl italic">{next.nickname}</div>
            </Link>
          )}
        </nav>
      </main>
    </div>
  );
}
