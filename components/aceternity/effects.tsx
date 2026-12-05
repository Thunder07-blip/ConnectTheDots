"use client";
/**
 * Aceternity-style effects, written for this project (no external registry): Spotlight, BackgroundBeams,
 * Aurora, Meteors, TextGenerate, FlipWords, NumberTicker, MovingBorder, CardSpotlight, TracingBeam, BentoGrid.
 */
import { animate, motion, AnimatePresence, useInView, useMotionTemplate, useMotionValue, useScroll, useSpring, useTransform } from "motion/react";
import { useEffect, useMemo, useRef, useState, type ReactNode, type MouseEvent } from "react";
import { cn } from "@/lib/utils";

export function Spotlight({ className, fill = "white" }: { className?: string; fill?: string }) {
  return (
    <svg className={cn("pointer-events-none absolute z-[1] h-[169%] w-[138%] opacity-0 animate-spotlight lg:w-[84%]", className)}
      xmlns="http://www.w3.org/2000/svg" viewBox="0 0 3787 2842" fill="none" aria-hidden>
      <g filter="url(#spot-filter)">
        <ellipse cx="1924.71" cy="273.501" rx="1924.71" ry="273.501" transform="matrix(-0.822377 -0.568943 -0.568943 0.822377 3631.88 2291.09)" fill={fill} fillOpacity="0.21" />
      </g>
      <defs>
        <filter id="spot-filter" x="0.860352" y="0.838989" width="3785.16" height="2840.26" filterUnits="userSpaceOnUse" colorInterpolationFilters="sRGB">
          <feFlood floodOpacity="0" result="BackgroundImageFix" />
          <feBlend mode="normal" in="SourceGraphic" in2="BackgroundImageFix" result="shape" />
          <feGaussianBlur stdDeviation="151" result="effect1_foregroundBlur" />
        </filter>
      </defs>
    </svg>
  );
}

const BEAM_PATHS = Array.from({ length: 22 }, (_, i) => {
  const o = i * 7;
  return `M-${380 - o} -${189 + o * 1.1}C-${380 - o} -${189 + o * 1.1} -${312 - o} ${216 - o} ${152 - o} ${343 - o}C${616 - o} ${470 - o} ${684 - o} ${875 - o} ${684 - o} ${875 - o}`;
});

export function BackgroundBeams({ className }: { className?: string }) {
  return (
    <div className={cn("pointer-events-none absolute inset-0 overflow-hidden [mask-image:radial-gradient(ellipse_at_center,black_20%,transparent_75%)]", className)} aria-hidden>
      <svg className="absolute h-full w-full" width="100%" height="100%" viewBox="0 0 696 316" fill="none" preserveAspectRatio="xMidYMid slice">
        <path d={BEAM_PATHS.join(" ")} stroke="url(#beams-static)" strokeOpacity="0.05" strokeWidth="0.5" />
        {BEAM_PATHS.map((d, i) => (
          <motion.path key={i} d={d} stroke={`url(#beam-grad-${i})`} strokeOpacity="0.45" strokeWidth="0.6" />
        ))}
        <defs>
          {BEAM_PATHS.map((_, i) => (
            <motion.linearGradient id={`beam-grad-${i}`} key={i} initial={{ x1: "0%", x2: "0%", y1: "0%", y2: "0%" }}
              animate={{ x1: ["0%", "100%"], x2: ["0%", "95%"], y1: ["0%", "100%"], y2: ["0%", `${93 + (i % 7)}%`] }}
              transition={{ duration: 9 + (i % 6) * 2.3, ease: "easeInOut", repeat: Infinity, delay: (i % 9) * 1.1 }}>
              <stop stopColor="#18CCFC" stopOpacity="0" />
              <stop stopColor="#18CCFC" />
              <stop offset="32.5%" stopColor="#6344F5" />
              <stop offset="100%" stopColor="#AE48FF" stopOpacity="0" />
            </motion.linearGradient>
          ))}
          <radialGradient id="beams-static" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(352 34) rotate(90) scale(555 1560.62)">
            <stop offset="0.0666667" stopColor="#d4d4d4" />
            <stop offset="0.243243" stopColor="#d4d4d4" />
            <stop offset="0.43594" stopColor="white" stopOpacity="0" />
          </radialGradient>
        </defs>
      </svg>
    </div>
  );
}

export function Aurora({ className }: { className?: string }) {
  return (
    <div className={cn("pointer-events-none absolute inset-0 overflow-hidden", className)} aria-hidden>
      <div className="absolute -inset-[10px] opacity-40 blur-[10px] invert-0 animate-aurora will-change-transform
        [background-image:repeating-linear-gradient(100deg,#000_0%,#000_7%,transparent_10%,transparent_12%,#000_16%),repeating-linear-gradient(100deg,#6366f1_10%,#a78bfa_15%,#22d3ee_20%,#c4b5fd_25%,#4f46e5_30%)]
        [background-size:300%,_200%] [background-position:50%_50%,50%_50%]
        [mask-image:radial-gradient(ellipse_at_100%_0%,black_10%,transparent_70%)]" />
    </div>
  );
}

export function Meteors({ number = 14, className }: { number?: number; className?: string }) {
  const meteors = useMemo(() => Array.from({ length: number }, (_, i) => ({
    left: `${(i * 37) % 100}%`, delay: `${((i * 0.73) % 4).toFixed(2)}s`, duration: `${4 + (i % 5)}s`,
  })), [number]);
  return (
    <div className={cn("pointer-events-none absolute inset-0 overflow-hidden", className)} aria-hidden>
      {meteors.map((m, i) => (
        <span key={i} className="absolute top-0 h-0.5 w-0.5 rotate-[215deg] animate-meteor rounded-full bg-slate-400 shadow-[0_0_0_1px_#ffffff10]
          before:absolute before:top-1/2 before:h-px before:w-[60px] before:-translate-y-1/2 before:bg-gradient-to-r before:from-indigo-300 before:to-transparent before:content-['']"
          style={{ left: m.left, animationDelay: m.delay, animationDuration: m.duration }} />
      ))}
    </div>
  );
}

export function TextGenerate({ words, className, delay = 0 }: { words: string; className?: string; delay?: number }) {
  const list = words.split(" ");
  return (
    <span className={className}>
      {list.map((w, i) => (
        <motion.span key={i} initial={{ opacity: 0, filter: "blur(8px)" }} animate={{ opacity: 1, filter: "blur(0px)" }}
          transition={{ duration: 0.45, delay: delay + i * 0.06 }} className="inline-block">
          {w}{i < list.length - 1 ? " " : ""}
        </motion.span>
      ))}
    </span>
  );
}

export function FlipWords({ words, interval = 2600, className }: { words: string[]; interval?: number; className?: string }) {
  const [i, setI] = useState(0);
  useEffect(() => { const t = setInterval(() => setI(x => (x + 1) % words.length), interval); return () => clearInterval(t); }, [words.length, interval]);
  return (
    <span className="relative inline-block">
      <AnimatePresence mode="wait">
        <motion.span key={words[i]} initial={{ opacity: 0, y: 12, filter: "blur(6px)" }} animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
          exit={{ opacity: 0, y: -12, filter: "blur(6px)" }} transition={{ duration: 0.35 }} className={cn("inline-block", className)}>
          {words[i]}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}

export function NumberTicker({ value, className, decimals = 0, suffix = "" }: { value: number; className?: string; decimals?: number; suffix?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true });
  const prev = useRef(0);
  useEffect(() => {
    if (!inView || !ref.current) return;
    const ctl = animate(prev.current, value, {
      duration: 1.1, ease: "easeOut",
      onUpdate: v => { if (ref.current) ref.current.textContent = v.toFixed(decimals) + suffix; },
    });
    prev.current = value;
    return () => ctl.stop();
  }, [value, inView, decimals, suffix]);
  return <span ref={ref} className={cn("tabular-nums", className)}>{(0).toFixed(decimals)}{suffix}</span>;
}

/** Button with a light that travels around its border. */
export function MovingBorderButton({ children, className, containerClassName, ...props }:
  React.ButtonHTMLAttributes<HTMLButtonElement> & { containerClassName?: string }) {
  return (
    <button {...props} className={cn("group relative overflow-hidden rounded-full p-px disabled:opacity-50", containerClassName)}>
      <span className="absolute inset-0 rounded-full spin-border" />
      <span className={cn("relative z-10 flex items-center justify-center gap-2 rounded-full bg-background/95 px-6 py-3 text-sm font-medium text-foreground backdrop-blur transition-colors group-hover:bg-background/80", className)}>
        {children}
      </span>
    </button>
  );
}

/** Card with a radial glow that follows the cursor. */
export function CardSpotlight({ children, className, color = "rgba(129,140,248,0.16)" }: { children: ReactNode; className?: string; color?: string }) {
  const x = useMotionValue(-400), y = useMotionValue(-400);
  const bg = useMotionTemplate`radial-gradient(360px circle at ${x}px ${y}px, ${color}, transparent 70%)`;
  const move = (e: MouseEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    x.set(e.clientX - r.left); y.set(e.clientY - r.top);
  };
  return (
    <div onMouseMove={move} onMouseLeave={() => { x.set(-400); y.set(-400); }}
      className={cn("group/spot relative overflow-hidden rounded-2xl border bg-card/60 glass", className)}>
      <motion.div className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-300 group-hover/spot:opacity-100" style={{ background: bg }} />
      <div className="relative">{children}</div>
    </div>
  );
}

/** A beam on the left that fills as you scroll through the content. */
export function TracingBeam({ children, className }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start 30%", "end 80%"] });
  const [h, setH] = useState(0);
  useEffect(() => {
    if (!ref.current) return;
    const ro = new ResizeObserver(() => setH(ref.current?.offsetHeight ?? 0));
    ro.observe(ref.current);
    return () => ro.disconnect();
  }, []);
  const y1 = useSpring(useTransform(scrollYProgress, [0, 0.8], [40, h]), { stiffness: 500, damping: 90 });
  const y2 = useSpring(useTransform(scrollYProgress, [0, 1], [30, h - 120]), { stiffness: 500, damping: 90 });
  return (
    <div ref={ref} className={cn("relative mx-auto w-full", className)}>
      <div className="absolute -left-6 top-1 hidden md:block xl:-left-10" aria-hidden>
        <div className="flex size-4 items-center justify-center rounded-full border border-indigo-400/40 bg-background shadow-[0_0_14px_rgba(129,140,248,.45)]">
          <div className="size-2 rounded-full bg-indigo-400" />
        </div>
        <svg viewBox={`0 0 20 ${h}`} width="20" height={h} className="ml-[-2px] block">
          <path d={`M 1 0 V -36 l 18 24 V ${h * 0.8} l -18 24 V ${h}`} fill="none" stroke="#9091A0" strokeOpacity="0.16" />
          <motion.path d={`M 1 0 V -36 l 18 24 V ${h * 0.8} l -18 24 V ${h}`} fill="none" stroke="url(#trace-grad)" strokeWidth="1.25" />
          <defs>
            <motion.linearGradient id="trace-grad" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1={y1} y2={y2}>
              <stop stopColor="#18CCFC" stopOpacity="0" />
              <stop stopColor="#18CCFC" />
              <stop offset="0.325" stopColor="#6344F5" />
              <stop offset="1" stopColor="#AE48FF" stopOpacity="0" />
            </motion.linearGradient>
          </defs>
        </svg>
      </div>
      {children}
    </div>
  );
}

export function BentoGrid({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cn("mx-auto grid grid-cols-1 gap-4 md:auto-rows-[19rem] md:grid-cols-3", className)}>{children}</div>;
}

export function BentoItem({ className, title, description, header, icon }: {
  className?: string; title: ReactNode; description: ReactNode; header?: ReactNode; icon?: ReactNode;
}) {
  return (
    <CardSpotlight className={cn("group/bento flex flex-col justify-between p-5 transition duration-300 hover:border-white/15", className)}>
      <div className="flex h-full flex-col justify-between gap-4">
        <div className="relative flex min-h-[7rem] flex-1 overflow-hidden rounded-xl">{header}</div>
        <div className="transition duration-300 group-hover/bento:translate-x-1">
          <div className="mb-1.5 flex items-center gap-2 text-indigo-300">{icon}</div>
          <div className="mb-1 font-semibold tracking-tight text-foreground">{title}</div>
          <div className="text-sm leading-relaxed text-muted-foreground">{description}</div>
        </div>
      </div>
    </CardSpotlight>
  );
}
