import { cn } from "@/lib/utils";
import { personaStyle } from "@/lib/personas";

export function PersonaAvatar({ id, size = "md", className }: { id?: string; size?: "sm" | "md" | "lg"; className?: string }) {
  const s = personaStyle(id);
  const dims = { sm: "size-7 text-[10px] rounded-lg", md: "size-9 text-xs rounded-xl", lg: "size-14 text-base rounded-2xl" }[size];
  return (
    <span className={cn("inline-flex shrink-0 items-center justify-center bg-gradient-to-br font-bold text-black/80 shadow-md ring-1", s.gradient, s.ring, dims, className)}>
      {s.initials}
    </span>
  );
}
