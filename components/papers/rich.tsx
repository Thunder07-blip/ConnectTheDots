import katex from "katex";
import { Fragment } from "react";
import { FitMath } from "./fit-math";

/** Inline rich text for paper prose: $maths$ (KaTeX), **bold** and *italic*. Server-renderable (no hooks). */
export function Rich({ text }: { text: string }) {
  const parts = text.split(/(\$[^$\n]+\$|\*\*[^*]+\*\*|\*[^*\n]+\*)/g);
  return (
    <>
      {parts.map((part, i) => {
        if (!part) return null;
        if (part.startsWith("$") && part.endsWith("$") && part.length > 2) {
          const html = katex.renderToString(part.slice(1, -1), { throwOnError: false, output: "html" });
          return <span key={i} dangerouslySetInnerHTML={{ __html: html }} />;
        }
        if (part.startsWith("**") && part.endsWith("**")) return <strong key={i} className="font-semibold text-foreground">{part.slice(2, -2)}</strong>;
        if (part.startsWith("*") && part.endsWith("*") && part.length > 2) return <em key={i} className="italic text-zinc-200">{part.slice(1, -1)}</em>;
        return <Fragment key={i}>{part}</Fragment>;
      })}
    </>
  );
}

/** Long equations are stacked onto several centred lines at their natural separators so they never overflow. */
function stack(tex: string): string {
  if (tex.length <= 60 || tex.includes("\\begin{cases}")) return tex;
  let parts = tex.split(/\\qquad/).map(t => t.trim().replace(/^,|,$/g, "").trim()).filter(Boolean);
  parts = parts.flatMap(t => t.length > 70 && t.includes("\\Longrightarrow")
    ? t.split(/\\quad\\Longrightarrow\\quad|\\Longrightarrow/).map((x, i) => (i ? "\\Longrightarrow\\; " : "") + x.trim())
    : t.length > 70 && /,\\quad /.test(t) ? t.split(/,\\quad /) : [t]);
  return parts.length > 1 ? `\\begin{gathered}${parts.join(" \\\\[8pt] ")}\\end{gathered}` : tex;
}

export function DisplayMath({ tex }: { tex: string }) {
  const stacked = stack(tex);
  const html = katex.renderToString(stacked, { displayMode: true, throwOnError: false, output: "html" });
  const long = stacked === tex && tex.length > 110;
  return <FitMath html={html} className={long ? "overflow-x-auto overflow-y-hidden py-2 text-[0.9rem] sm:text-[1rem]" : "overflow-x-auto overflow-y-hidden py-2 text-[1rem] sm:text-[1.2rem]"} />;
}
