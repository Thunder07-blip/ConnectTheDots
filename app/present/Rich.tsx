"use client";
import { Fragment, memo, useMemo, type ReactNode } from "react";
import katex from "katex";
import "katex/dist/katex.min.css";

/**
 * Tiny markdown-ish renderer whose math is always typeset by KaTeX.
 * Supports: $inline$, $$display$$ (one or many lines),
 * **bold**, *italic*, `code`, ### headings, - / 1. lists, > callouts, | tables |, ~~~ or ``` fences.
 */

const cache = new Map<string, string>();
export function tex(src: string, display = false): string {
  const key = (display ? "D:" : "I:") + src;
  let html = cache.get(key);
  if (html === undefined) {
    html = katex.renderToString(src, { displayMode: display, throwOnError: false, strict: "ignore", output: "html" });
    cache.set(key, html);
  }
  return html;
}

export function Tex({ src, display = false, className }: { src: string; display?: boolean; className?: string }) {
  return <span className={(display ? "px-tex-d " : "px-tex ") + (className ?? "")} dangerouslySetInnerHTML={{ __html: tex(src, display) }} />;
}

const INLINE = /(\$\$[^$]+\$\$|\$[^$\n]+?\$|\*\*[^*]+\*\*|`[^`\n]+`|\*[^*\s][^*\n]*?\*)/g;

export function inline(text: string, key = ""): ReactNode[] {
  const out: ReactNode[] = [];
  let last = 0, n = 0;
  for (const m of text.matchAll(INLINE)) {
    const s = m[0], i = m.index ?? 0;
    if (i > last) out.push(text.slice(last, i));
    const k = key + "-" + n++;
    if (s.startsWith("$$")) out.push(<Tex key={k} src={s.slice(2, -2)} />);
    else if (s.startsWith("$")) out.push(<Tex key={k} src={s.slice(1, -1)} />);
    else if (s.startsWith("**")) out.push(<strong key={k}>{inline(s.slice(2, -2), k)}</strong>);
    else if (s.startsWith("`")) out.push(<code key={k} className="px-ic">{s.slice(1, -1)}</code>);
    else out.push(<em key={k}>{inline(s.slice(1, -1), k)}</em>);
    last = i + s.length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

/** Split a table row on "|" but never inside $math$. */
function cells(row: string): string[] {
  const t = row.trim().replace(/^\|/, "").replace(/\|$/, "");
  const res: string[] = []; let cur = "", math = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (c === "$" && t[i - 1] !== "\\") math = !math;
    if (c === "|" && !math) { res.push(cur.trim()); cur = ""; } else cur += c;
  }
  res.push(cur.trim());
  return res;
}

type Node =
  | { k: "p"; text: string } | { k: "h"; text: string } | { k: "math"; tex: string }
  | { k: "ul" | "ol"; items: string[] } | { k: "quote"; text: string }
  | { k: "table"; head: string[]; rows: string[][] } | { k: "code"; lang: string; code: string };

export function parse(src: string): Node[] {
  const text = src.replace(/\\`/g, "`");
  const lines = text.split("\n");
  const nodes: Node[] = [];
  let para: string[] = [];
  const flush = () => { if (para.length) { nodes.push({ k: "p", text: para.join(" ") }); para = []; } };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i], t = line.trim();
    if (/^(~~~|```)/.test(t)) {
      flush();
      const fence = t.slice(0, 3), lang = t.slice(3).trim(); const buf: string[] = [];
      while (++i < lines.length && !lines[i].trim().startsWith(fence)) buf.push(lines[i]);
      nodes.push({ k: "code", lang, code: buf.join("\n") });
    } else if (t.startsWith("$$")) {
      flush();
      let body = t.slice(2);
      if (body.trim().endsWith("$$") && body.trim().length >= 2) body = body.trim().slice(0, -2);
      else {
        const buf = [body];
        while (++i < lines.length && !lines[i].includes("$$")) buf.push(lines[i]);
        if (i < lines.length) buf.push(lines[i].slice(0, lines[i].indexOf("$$")));
        body = buf.join("\n");
      }
      nodes.push({ k: "math", tex: body.trim() });
    } else if (/^#{1,4}\s/.test(t)) {
      flush(); nodes.push({ k: "h", text: t.replace(/^#+\s*/, "") });
    } else if (t.startsWith(">")) {
      flush(); const buf = [t.replace(/^>\s?/, "")];
      while (i + 1 < lines.length && lines[i + 1].trim().startsWith(">")) buf.push(lines[++i].trim().replace(/^>\s?/, ""));
      nodes.push({ k: "quote", text: buf.join(" ") });
    } else if (t.startsWith("|")) {
      flush(); const rows: string[][] = [];
      i--;
      while (i + 1 < lines.length && lines[i + 1].trim().startsWith("|")) {
        const r = lines[++i].trim();
        if (/^\|[\s:|-]+\|$/.test(r)) continue;
        rows.push(cells(r));
      }
      nodes.push({ k: "table", head: rows[0] ?? [], rows: rows.slice(1) });
    } else if (/^([-*•])\s+/.test(t) || /^\d+[.)]\s+/.test(t)) {
      flush(); const ordered = /^\d/.test(t); const items: string[] = [];
      i--;
      while (i + 1 < lines.length) {
        const nx = lines[i + 1].trim();
        if (ordered ? /^\d+[.)]\s+/.test(nx) : /^([-*•])\s+/.test(nx)) { items.push(nx.replace(/^([-*•]|\d+[.)])\s+/, "")); i++; }
        else if (nx && !/^([-*•]|\d+[.)])\s/.test(nx) && items.length && /^\s{2,}/.test(lines[i + 1])) { items[items.length - 1] += " " + nx; i++; }
        else break;
      }
      nodes.push({ k: ordered ? "ol" : "ul", items });
    } else if (!t) flush();
    else para.push(t);
  }
  flush();
  return nodes;
}

function RichImpl({ text, className }: { text: string; className?: string }) {
  const nodes = useMemo(() => parse(text), [text]);
  return (
    <div className={"px-rich " + (className ?? "")}>
      {nodes.map((n, i) => {
        const k = String(i);
        switch (n.k) {
          case "p": return <p key={k}>{inline(n.text, k)}</p>;
          case "h": return <h4 key={k}>{inline(n.text, k)}</h4>;
          case "math": return <div key={k} className="px-math" dangerouslySetInnerHTML={{ __html: tex(n.tex, true) }} />;
          case "ul": return <ul key={k}>{n.items.map((it, j) => <li key={j}>{inline(it, k + j)}</li>)}</ul>;
          case "ol": return <ol key={k}>{n.items.map((it, j) => <li key={j}>{inline(it, k + j)}</li>)}</ol>;
          case "quote": return <blockquote key={k}>{inline(n.text, k)}</blockquote>;
          case "code": return <pre key={k} className="px-code"><code>{n.code}</code></pre>;
          case "table": return (
            <div key={k} className="px-tablewrap"><table className="px-table">
              <thead><tr>{n.head.map((h, j) => <th key={j}>{inline(h, k + "h" + j)}</th>)}</tr></thead>
              <tbody>{n.rows.map((r, j) => <tr key={j}>{r.map((c, x) => <td key={x}>{inline(c, k + j + "-" + x)}</td>)}</tr>)}</tbody>
            </table></div>);
        }
      })}
    </div>
  );
}
export const Rich = memo(RichImpl);
export const RichInline = ({ text }: { text: string }) => <Fragment>{inline(text.replace(/\\`/g, "`"))}</Fragment>;

/** LLM answers sometimes use \\( \\) and \\[ \\] delimiters; convert them to $ / $$ before parsing. */
export function normaliseDelimiters(s: string): string {
  return s
    .replace(/\\\[([\s\S]+?)\\\]/g, (_, m) => "\n$$" + m + "$$\n")
    .replace(/\\\((.+?)\\\)/g, (_, m) => "$" + m + "$");
}
