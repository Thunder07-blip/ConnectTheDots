"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { BookOpen, GraduationCap, LayoutDashboard } from "lucide-react";
import { api } from "@/lib/api";
import type { Health } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { GitHubMark, Logo } from "./brand";
import { ThemeToggle } from "@/lib/theme";

const NAV = [
  { href: "/learn", label: "Learn", icon: GraduationCap },
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/papers", label: "Papers", icon: BookOpen },
];

export function useHealth() {
  const [h, setH] = useState<Health | null | undefined>(undefined);
  useEffect(() => {
    const ac = new AbortController();
    let tries = 0;
    const ping = () => api.health(ac.signal).then(setH).catch(() => {
      if (ac.signal.aborted) return;
      if (++tries < 15) setTimeout(ping, 1500); else setH(null); // backend may still be booting
    });
    ping();
    return () => ac.abort();
  }, []);
  return h;
}

export function StatusPill({ health }: { health: Health | null | undefined }) {
  const state = health === undefined ? "connecting" : health === null ? "offline" : health.llm === "gemini" ? "gemini" : "local";
  const label = { connecting: "Connecting…", offline: "Backend offline", gemini: "Gemini live", local: "Offline tutor" }[state];
  const dot = { connecting: "bg-zinc-400", offline: "bg-rose-400", gemini: "bg-emerald-400", local: "bg-amber-300" }[state];
  const tip = state === "gemini" ? `Lessons written by ${health?.models?.strong ?? "Gemini"} · ${health?.concepts} concepts · ${health?.chunks} reference chunks`
    : state === "local" ? "No GEMINI_API_KEY set: lessons come from the deterministic offline generator."
    : state === "offline" ? "Start everything with: npm run dev" : "Waiting for the orchestrator…";
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span className="inline-flex items-center gap-2 rounded-full border bg-white/[0.03] px-3 py-1 text-xs text-muted-foreground">
          <span className="relative flex size-2">
            {state === "gemini" && <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60" />}
            <span className={cn("relative inline-flex size-2 rounded-full", dot)} />
          </span>
          {label}
        </span>
      </TooltipTrigger>
      <TooltipContent>{tip}</TooltipContent>
    </Tooltip>
  );
}

export function SiteHeader({ className }: { className?: string }) {
  const path = usePathname();
  const health = useHealth();
  return (
    <header className={cn("sticky top-0 z-40 border-b border-white/[0.06] bg-background/70 backdrop-blur-xl", className)}>
      <div className="mx-auto flex h-14 max-w-[1600px] items-center gap-4 px-4 sm:px-6">
        <Link href="/" className="flex items-center gap-2.5 font-semibold tracking-tight">
          <Logo />
          <span className="hidden sm:inline">ConnectTheDots<span className="text-muted-foreground font-normal"> AI</span></span>
        </Link>
        <nav className="ml-2 flex items-center gap-1">
          {NAV.map(({ href, label, icon: Icon }) => {
            const on = path?.startsWith(href);
            return (
              <Link key={href} href={href}
                className={cn("relative flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm transition-colors",
                  on ? "text-foreground bg-white/[0.07]" : "text-muted-foreground hover:text-foreground")}>
                <Icon className="size-4" /><span className="hidden md:inline">{label}</span>
              </Link>
            );
          })}
        </nav>
        <div className="ml-auto flex items-center gap-3">
          <StatusPill health={health} />
          <ThemeToggle />
          <a href="https://github.com/Thunder07-blip/ConnectTheDots" target="_blank" rel="noreferrer"
            className="hidden text-muted-foreground transition-colors hover:text-foreground sm:block" aria-label="GitHub repository">
            <GitHubMark className="size-5" />
          </a>
        </div>
      </div>
    </header>
  );
}
