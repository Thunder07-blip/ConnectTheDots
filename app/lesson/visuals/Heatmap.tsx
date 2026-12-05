"use client";
import { useState } from "react";
import type { VisualBlock } from "../schema";

type B = Extract<VisualBlock, { t: "heatmap" }>;
const CELL = 38, LEFT = 74, TOP = 64;

/** Token-to-token weight matrix. The matrix is data from a tool (matrix_ref), never written by the model. */
export default function Heatmap({ b }: { b: B }) {
  const tokens = b.tokens!, M = b.matrix!, n = tokens.length;
  const start = Math.max(0, b.focus ? tokens.findIndex(t => t.toLowerCase() === b.focus!.toLowerCase()) : -1);
  const [row, setRow] = useState(start);
  const [cell, setCell] = useState<[number, number] | null>(null);
  const size = LEFT + n * CELL + 8, height = TOP + n * CELL + 8;
  const max = Math.max(...M.flat(), 1e-9);
  const top = row >= 0 ? M[row].map((v, j) => ({ t: tokens[j], v })).sort((a, c) => c.v - a.v).slice(0, 4) : [];

  return (
    <figure className="lv-fig" aria-label={b.alt}>
      <svg viewBox={`0 0 ${size} ${height}`} className="lv-svg" role="img" aria-label={b.alt}>
        {tokens.map((t, j) => (
          <text key={"c" + j} transform={`translate(${LEFT + j * CELL + CELL / 2} ${TOP - 8}) rotate(-40)`} className="lv-tick" textAnchor="start">{t}</text>
        ))}
        {tokens.map((t, i) => (
          <g key={"r" + i} onClick={() => setRow(i === row ? -1 : i)} style={{ cursor: "pointer" }}>
            <text x={LEFT - 8} y={TOP + i * CELL + CELL / 2 + 4} textAnchor="end" className={"lv-tick" + (i === row ? " strong" : "")}>{t}</text>
            {M[i].map((v, j) => (
              <rect key={j} x={LEFT + j * CELL} y={TOP + i * CELL} width={CELL - 2} height={CELL - 2} rx={5}
                fill="#fbbf24" fillOpacity={0.06 + 0.94 * (v / max)}
                stroke={i === row ? "#e0e7ff" : cell && cell[0] === i && cell[1] === j ? "#818cf8" : "transparent"} strokeWidth={i === row ? 1.4 : 1.8}
                onMouseEnter={() => setCell([i, j])} onMouseLeave={() => setCell(null)}>
                <title>{`${t} → ${tokens[j]}: ${v.toFixed(3)}`}</title>
              </rect>
            ))}
          </g>
        ))}
      </svg>
      <p className="lv-readout" aria-live="polite">
        {cell ? <><b>{tokens[cell[0]]}</b> attends to <b>{tokens[cell[1]]}</b> with weight <b>{M[cell[0]][cell[1]].toFixed(3)}</b></>
          : row >= 0 ? <><b>{tokens[row]}</b> attends most to {top.map(x => `${x.t} (${x.v.toFixed(2)})`).join(", ")}</>
          : "Click a row to see where that token looks. Each row sums to 1."}
      </p>
    </figure>
  );
}
