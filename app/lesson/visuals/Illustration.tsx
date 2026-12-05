import type { IllustrationTemplate, VisualBlock } from "../schema";
import { KIND } from "../theme";

type B = Extract<VisualBlock, { t: "illustration" }>;

const WORDS = ["The", "animal", "didn't", "cross", "the", "road", "because", "it", "was", "tired"];

/** Flat analogy illustrations from a closed template set. Labels are drawn by us; no text is generated inside art. */
function Art({ id }: { id: IllustrationTemplate }) {
  if (id === "attention_spotlight") {
    const x = (i: number) => 28 + i * 52;
    return (
      <svg viewBox="0 0 560 190" className="lv-svg" aria-hidden>
        <path d={`M${x(7)} 82 C${x(7)} 14 ${x(1)} 14 ${x(1)} 82`} fill="none" stroke={KIND.weight.stroke} strokeWidth={4.5} strokeLinecap="round" />
        <path d={`M${x(7)} 82 C${x(7)} 40 ${x(5)} 40 ${x(5)} 82`} fill="none" stroke={KIND.weight.stroke} strokeWidth={1.5} strokeDasharray="4 4" opacity={0.7} />
        <path d={`M${x(7)} 82 C${x(7)} 50 ${x(9)} 50 ${x(9)} 82`} fill="none" stroke={KIND.weight.stroke} strokeWidth={1.5} strokeDasharray="4 4" opacity={0.45} />
        {WORDS.map((w, i) => (
          <g key={i}>
            <rect x={x(i) - 24} y={86} width={48} height={34} rx={9} fill={i === 7 ? KIND.focus.fill : i === 1 ? KIND.weight.fill : KIND.token.fill} stroke={i === 7 ? KIND.focus.stroke : i === 1 ? KIND.weight.stroke : KIND.token.stroke} strokeWidth={1.6} />
            <text x={x(i)} y={108} textAnchor="middle" className="lv-nsub">{w}</text>
          </g>
        ))}
        <text x={280} y={160} textAnchor="middle" className="lv-axis">“it” looks back and gives most of its attention to “animal”</text>
      </svg>
    );
  }
  if (id === "token_to_vector") {
    return (
      <svg viewBox="0 0 560 170" className="lv-svg" aria-hidden>
        {["Text", "Token", "ID", "Vector"].map((l, i) => (
          <g key={l} transform={`translate(${24 + i * 138} 50)`}>
            <rect width={110} height={56} rx={12} fill={[KIND.neutral, KIND.token, KIND.op, KIND.vector][i].fill} stroke={[KIND.neutral, KIND.token, KIND.op, KIND.vector][i].stroke} strokeWidth={1.6} />
            <text x={55} y={24} textAnchor="middle" className="lv-nlabel">{l}</text>
            <text x={55} y={42} textAnchor="middle" className="lv-nsub">{["“bank”", "bank", "3041", "[0.2, −0.7 …]"][i]}</text>
            {i < 3 && <path d="M116 28h16m0 0-6-5m6 5-6 5" stroke="#7c82a6" strokeWidth={1.8} fill="none" strokeLinecap="round" />}
          </g>
        ))}
        {[0.5, 0.9, 0.3, 0.7, 0.2, 0.8].map((h, i) => <rect key={i} x={430 + i * 16} y={150 - h * 44} width={11} height={h * 44} rx={3} fill={KIND.vector.stroke} opacity={0.8} />)}
        <text x={280} y={158} textAnchor="middle" className="lv-axis" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 560 190" className="lv-svg" aria-hidden>
      {[
        { x: 30, k: KIND.token, t: "Query", s: "what am I looking for?", g: <><circle cx={55} cy={54} r={15} fill="none" stroke={KIND.token.stroke} strokeWidth={4} /><path d="m66 66 14 14" stroke={KIND.token.stroke} strokeWidth={5} strokeLinecap="round" /></> },
        { x: 202, k: KIND.weight, t: "Key", s: "what do I offer for matching?", g: <><path d="M40 52h46l12 14-12 14H40z" fill="none" stroke={KIND.weight.stroke} strokeWidth={4} strokeLinejoin="round" /><circle cx={52} cy={66} r={4} fill={KIND.weight.stroke} /></> },
        { x: 374, k: KIND.op, t: "Value", s: "what do I contribute?", g: <><rect x={42} y={46} width={40} height={36} rx={4} fill="none" stroke={KIND.op.stroke} strokeWidth={4} /><path d="M62 46v36" stroke={KIND.op.stroke} strokeWidth={3} /></> },
      ].map(c => (
        <g key={c.t} transform={`translate(${c.x} 18)`}>
          <rect width={156} height={134} rx={14} fill={c.k.fill} stroke={c.k.stroke} strokeWidth={1.6} />
          <g transform="translate(10 0)">{c.g}</g>
          <text x={78} y={104} textAnchor="middle" className="lv-nlabel" fill={c.k.ink}>{c.t}</text>
          <text x={78} y={122} textAnchor="middle" className="lv-nsub" fill={c.k.ink}>{c.s}</text>
        </g>
      ))}
      <text x={280} y={178} textAnchor="middle" className="lv-axis">Library lookup: ask, match the labels, borrow the contents</text>
    </svg>
  );
}

export default function Illustration({ b }: { b: B }) {
  return (
    <figure className="lv-fig" role="img" aria-label={b.alt}>
      <Art id={b.template} />
      {b.caption && <figcaption className="lv-readout">{b.caption}</figcaption>}
    </figure>
  );
}
