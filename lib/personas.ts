/** Presentation-only persona metadata (the backend's personas.json owns the teaching behaviour). */
export const PERSONA_STYLE: Record<string, { initials: string; gradient: string; ring: string; vibe: string }> = {
  rahul_verma: { initials: "RV", gradient: "from-indigo-400 via-violet-500 to-fuchsia-500", ring: "ring-indigo-400/40", vibe: "Structured mentor" },
  ananya_iyer: { initials: "AI", gradient: "from-amber-300 via-orange-400 to-rose-500", ring: "ring-amber-400/40", vibe: "Visual storyteller" },
  vikram_rao: { initials: "VR", gradient: "from-sky-300 via-cyan-400 to-teal-500", ring: "ring-cyan-400/40", vibe: "Precise professor" },
  karthik_reddy: { initials: "KR", gradient: "from-emerald-300 via-green-400 to-lime-500", ring: "ring-emerald-400/40", vibe: "Hands-on engineer" },
};
export const personaStyle = (id?: string) => PERSONA_STYLE[id ?? ""] ?? PERSONA_STYLE.rahul_verma;

/** Client-side preview of the backend routing rules (personas.json); the server stays authoritative. */
export function previewPersona(p: { preferred_depth?: string; math_level?: string; programming_level?: string; learning_preference?: string }) {
  const lvl = (v?: string) => ["beginner", "intermediate", "advanced"].indexOf(v ?? "");
  if (p.preferred_depth === "implementation" && lvl(p.programming_level) >= 1) return "karthik_reddy";
  if (p.preferred_depth === "mathematics" && lvl(p.math_level) >= 1) return "vikram_rao";
  if (p.learning_preference === "visual" || p.math_level === "beginner") return "ananya_iyer";
  return "rahul_verma";
}
