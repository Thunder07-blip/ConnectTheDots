"use client";
import { useState } from "react";
import { BookOpen, MessagesSquare, Route } from "lucide-react";
import { cn } from "@/lib/utils";
import { Roadmap } from "./roadmap";
import { LessonView } from "./lesson-view";
import { TutorPanel } from "./tutor-panel";

/** Screen 3 of the blueprint: roadmap (left) · teaching content (centre) · tutor, trace and map (right). */
export function Workspace() {
  const [mobile, setMobile] = useState<"path" | "lesson" | "tutor">("lesson");
  const [tab, setTab] = useState("tutor");
  return (
    <div className="mx-auto w-full max-w-[1600px]">
      <div className="grid lg:grid-cols-[272px_minmax(0,1fr)_380px]">
        <aside className={cn("border-white/[0.06] lg:sticky lg:top-14 lg:block lg:h-[calc(100dvh-3.5rem)] lg:border-r", mobile === "path" ? "block h-[calc(100dvh-7rem)]" : "hidden")}>
          <Roadmap onPicked={() => setMobile("lesson")} />
        </aside>
        <main className={cn("min-w-0 px-4 pb-28 pt-8 sm:px-8 lg:block lg:px-10 xl:px-14", mobile === "lesson" ? "block" : "hidden")}>
          <div className="mx-auto max-w-3xl"><LessonView onExplain={() => { setTab("tutor"); setMobile("tutor"); }} /></div>
        </main>
        <aside className={cn("border-white/[0.06] lg:sticky lg:top-14 lg:block lg:h-[calc(100dvh-3.5rem)] lg:border-l", mobile === "tutor" ? "block h-[calc(100dvh-7rem)]" : "hidden")}>
          <TutorPanel tab={tab} setTab={setTab} />
        </aside>
      </div>
      <nav className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-3 border-t border-white/10 bg-background/90 backdrop-blur-xl lg:hidden">
        {([["path", "Path", Route], ["lesson", "Lesson", BookOpen], ["tutor", "Tutor", MessagesSquare]] as const).map(([k, l, Icon]) => (
          <button key={k} onClick={() => setMobile(k)} className={cn("flex flex-col items-center gap-1 py-2.5 text-xs", mobile === k ? "text-indigo-300" : "text-muted-foreground")}>
            <Icon className="size-5" />{l}
          </button>
        ))}
      </nav>
    </div>
  );
}
