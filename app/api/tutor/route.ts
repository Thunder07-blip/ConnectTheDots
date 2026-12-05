import { NextResponse } from "next/server";
import { SECTIONS, TOPIC, theoryAsText } from "../../present/content";

/**
 * Live tutor for the presentation tab.
 * Set GEMINI_API_KEY (and optionally GEMINI_MODEL) in .env.local to enable it.
 * Without a key, GET reports { live: false } and the page answers from its offline knowledge base.
 */
export const dynamic = "force-dynamic";

const MODEL = process.env.GEMINI_MODEL || "gemini-2.5-flash";
const THEORY = theoryAsText();

const SYSTEM = `You are "Dot", the live tutor inside ConnectTheDots AI, presenting the lesson "${TOPIC.title}: ${TOPIC.subtitle}".
The learner already knows: ${TOPIC.prerequisites.join(", ")}. This topic unlocks: ${TOPIC.unlocks.join(", ")}.

How to answer:
- Ground every answer in the LESSON below; you may add standard textbook knowledge, but never contradict the lesson and never invent citations or numbers.
- Teach by connection: relate new ideas to something the learner knows, then say in one sentence where the connection stops.
- Write all math in LaTeX with $...$ for inline and $$...$$ on their own lines for display. Never use \\( \\) or \\[ \\].
- Use short paragraphs, "- " bullet lists, **bold** for key terms, and pipe tables when comparing. Use fenced code only for code.
- Be thorough but focused: 120–350 words unless the learner asks for more. If a question is off-topic, answer briefly and steer back.
- When a chapter of the lesson is especially relevant, end with a line exactly like: [[chapter:<id>]] using one of these ids: ${SECTIONS.map(s => s.id).join(", ")}.

LESSON
${THEORY}`;

export async function GET() {
  return NextResponse.json({ live: Boolean(process.env.GEMINI_API_KEY), model: process.env.GEMINI_API_KEY ? MODEL : null });
}

type Turn = { role: "user" | "tutor"; text: string };

export async function POST(req: Request) {
  const key = process.env.GEMINI_API_KEY;
  if (!key) return NextResponse.json({ error: "Live tutor not configured" }, { status: 503 });
  let body: { history?: Turn[]; question?: string; slide?: string };
  try { body = await req.json(); } catch { return NextResponse.json({ error: "Bad request" }, { status: 400 }); }
  const question = String(body.question ?? "").slice(0, 2000).trim();
  if (!question) return NextResponse.json({ error: "Empty question" }, { status: 400 });
  const slide = SECTIONS.find(s => s.id === body.slide);
  const history = (body.history ?? []).slice(-10).map(t => ({
    role: t.role === "user" ? "user" : "model",
    parts: [{ text: String(t.text).slice(0, 4000) }],
  }));
  const contents = [
    ...history,
    { role: "user", parts: [{ text: (slide ? `[The learner is looking at chapter "${slide.id}": ${slide.title}]\n` : "") + question }] },
  ];

  try {
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(MODEL)}:generateContent`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: SYSTEM }] },
        contents,
        generationConfig: { temperature: 0.4, maxOutputTokens: 2048 },
      }),
    });
    if (!res.ok) return NextResponse.json({ error: `Model error ${res.status}` }, { status: 502 });
    const data = await res.json();
    const text: string = (data?.candidates?.[0]?.content?.parts ?? []).map((p: { text?: string }) => p.text ?? "").join("").trim();
    if (!text) return NextResponse.json({ error: "Empty answer" }, { status: 502 });
    const m = text.match(/\[\[chapter:([a-z0-9-]+)\]\]\s*$/i);
    return NextResponse.json({ text: text.replace(/\[\[chapter:[^\]]+\]\]\s*$/i, "").trim(), section: m?.[1], model: MODEL });
  } catch {
    return NextResponse.json({ error: "Network error" }, { status: 502 });
  }
}
