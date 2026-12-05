"use client";
import { useEffect } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Loader2 } from "lucide-react";
import { SiteHeader } from "@/components/site/header";
import { Onboarding } from "@/components/learn/onboarding";
import { Diagnostic, Reveal, Starting } from "@/components/learn/flow-screens";
import { Workspace } from "@/components/learn/workspace";
import { useLearn } from "@/lib/store";

export default function LearnPage() {
  const phase = useLearn(s => s.phase);
  const boot = useLearn(s => s.boot);
  useEffect(() => { if (useLearn.getState().phase === "boot") void boot(); }, [boot]);

  return (
    <div className="relative min-h-dvh">
      <div className="pointer-events-none fixed inset-0 -z-10 bg-dots opacity-40 mask-radial" />
      <div className="pointer-events-none fixed -top-40 left-1/2 -z-10 h-80 w-[60rem] -translate-x-1/2 rounded-full bg-indigo-500/10 blur-3xl" />
      <SiteHeader />
      <AnimatePresence mode="wait">
        <motion.div key={phase} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }}>
          {phase === "boot" && <div className="flex min-h-[70vh] items-center justify-center"><Loader2 className="size-6 animate-spin text-muted-foreground" /></div>}
          {phase === "onboarding" && <Onboarding />}
          {phase === "starting" && <Starting />}
          {phase === "diagnostic" && <Diagnostic />}
          {phase === "reveal" && <Reveal />}
          {phase === "workspace" && <Workspace />}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
