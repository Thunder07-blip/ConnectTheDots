"use client";
import { Fragment, useState } from "react";
import type { DiagramId } from "./content";
import { Rich, Tex } from "./Rich";

/* Colour roles: encoder = indigo, decoder = amber, representation/context = green, neutral = slate. */
const ENC = "#3b4cca", ENC_BG = "#e6e9ff", DEC = "#c47a06", DEC_BG = "#fdf0d6", REP = "#1f9d6b", REP_BG = "#d4f3e5", INK = "#14213d", MUTE = "#5b6b87", LINE = "#c3cde2";

function Defs() {
  return (
    <defs>
      {[["ar", INK], ["arE", ENC], ["arD", DEC], ["arR", REP], ["arM", MUTE]].map(([id, c]) => (
        <marker key={id} id={"px-" + id} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
          <path d="M0 0 10 5 0 10z" fill={c} />
        </marker>
      ))}
    </defs>
  );
}
const Arrow = ({ d, c = "ar", dash, w = 1.8 }: { d: string; c?: string; dash?: boolean; w?: number }) => {
  const col = { ar: INK, arE: ENC, arD: DEC, arR: REP, arM: MUTE }[c] ?? INK;
  return <path d={d} fill="none" stroke={col} strokeWidth={w} strokeDasharray={dash ? "5 4" : undefined} markerEnd={`url(#px-${c})`} />;
};
const Box = ({ x, y, w, h, fill, stroke, label, sub, r = 10, fs = 15, onClick, active }: {
  x: number; y: number; w: number; h: number; fill: string; stroke: string; label: string; sub?: string; r?: number; fs?: number; onClick?: () => void; active?: boolean;
}) => (
  <g className={onClick ? "px-hit" + (active ? " on" : "") : undefined} onClick={onClick} role={onClick ? "button" : undefined} tabIndex={onClick ? 0 : undefined}
    onKeyDown={onClick ? e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onClick(); } } : undefined}>
    <rect x={x} y={y} width={w} height={h} rx={r} fill={fill} stroke={stroke} strokeWidth={active ? 3 : 1.6} />
    <text x={x + w / 2} y={y + h / 2 + (sub ? -4 : 5)} textAnchor="middle" className="px-dl" style={{ fontSize: fs }}>{label}</text>
    {sub && <text x={x + w / 2} y={y + h / 2 + 14} textAnchor="middle" className="px-ds">{sub}</text>}
  </g>
);
const Tok = ({ x, y, t, c = "#fff", s = LINE, w = 76 }: { x: number; y: number; t: string; c?: string; s?: string; w?: number }) => (
  <g><rect x={x - w / 2} y={y - 15} width={w} height={30} rx={8} fill={c} stroke={s} strokeWidth={1.4} />
    <text x={x} y={y + 5} textAnchor="middle" className="px-dt">{t}</text></g>
);

/* ───────────────────────── 1. Overview */
function Overview() {
  const ins = ["I", "love", "cats"], outs = ["J’", "aime", "les", "chats"];
  return (
    <svg viewBox="0 0 960 305" className="px-svg" role="img" aria-label="Input tokens flow into an encoder, which produces a representation Z, which a decoder turns into output tokens one at a time, feeding each output back in.">
      <Defs />
      <text x="80" y="40" textAnchor="middle" className="px-cap">input x₁…ₙ</text>
      {ins.map((t, i) => <g key={t}><Tok x={80} y={95 + i * 55} t={t} /><Arrow d={`M120 ${95 + i * 55} C 150 ${95 + i * 55}, 150 150, 182 150`} c="arE" w={1.4} /></g>)}
      <Box x={186} y={70} w={170} h={160} fill={ENC_BG} stroke={ENC} label="Encoder" sub="reads all of x at once" fs={19} />
      <text x={271} y={250} textAnchor="middle" className="px-ds">bidirectional · f_φ</text>
      <Arrow d="M358 150 H 402" c="arR" />
      <text x="472" y="40" textAnchor="middle" className="px-cap">representation Z</text>
      {[0, 1, 2].map(j => (
        <g key={j}>{[0, 1, 2, 3, 4].map(k => <rect key={k} x={432 + j * 28} y={92 + k * 24} width={20} height={20} rx={4} fill={REP_BG} stroke={REP} strokeWidth={1.3} opacity={1 - k * 0.1} />)}
          <text x={442 + j * 28} y={228} textAnchor="middle" className="px-ds">h{"₁₂₃"[j]}</text></g>
      ))}
      <Arrow d="M520 150 H 566" c="arR" />
      <Box x={570} y={70} w={170} h={160} fill={DEC_BG} stroke={DEC} label="Decoder" sub="writes one token at a time" fs={19} />
      <text x={620} y={252} textAnchor="middle" className="px-ds">autoregressive · g_ψ</text>
      <text x="870" y="40" textAnchor="middle" className="px-cap">output y₁…ₘ</text>
      {outs.map((t, i) => <g key={t}><Arrow d={`M742 150 C 780 150, 790 ${75 + i * 50}, 830 ${75 + i * 50}`} c="arD" w={1.4} /><Tok x={870} y={75 + i * 50} t={t} c={DEC_BG} s={DEC} /></g>)}
      <Arrow d="M870 240 V 292 H 700 V 234" dash c="arD" />
      <text x="785" y="285" textAnchor="middle" className="px-ds">previous token yₜ₋₁ fed back in</text>
    </svg>
  );
}

/* ───────────────────────── 2. RNN seq2seq */
function RNN() {
  const src = ["I", "love", "cats", "⟨eos⟩"], dIn = ["⟨bos⟩", "J’", "aime", "les", "chats"], dOut = ["J’", "aime", "les", "chats", "⟨eos⟩"];
  const ex = (i: number) => 50 + i * 100, dx = (i: number) => 560 + i * 92;
  return (
    <svg viewBox="0 0 1020 340" className="px-svg" role="img" aria-label="Unrolled sequence-to-sequence RNN. Four encoder cells read I love cats eos; the final state c initialises five decoder cells that output J'aime les chats eos.">
      <Defs />
      <text x={ex(1.5) + 32} y={36} textAnchor="middle" className="px-cap" fill={ENC}>ENCODER RNN</text>
      <text x={dx(2) + 30} y={36} textAnchor="middle" className="px-cap" fill={DEC}>DECODER RNN</text>
      {src.map((t, i) => (
        <g key={i}>
          <Tok x={ex(i) + 32} y={292} t={t} w={70} />
          <Arrow d={`M${ex(i) + 32} 276 V 197`} c="arE" w={1.4} />
          <Box x={ex(i)} y={145} w={64} h={50} fill={ENC_BG} stroke={ENC} label={"h" + "₁₂₃₄"[i]} />
          {i > 0 && <Arrow d={`M${ex(i - 1) + 64} 170 H ${ex(i) - 2}`} c="arE" />}
        </g>
      ))}
      <Arrow d={`M${ex(3) + 64} 170 H 440`} c="arR" />
      <circle cx={472} cy={170} r={30} fill={REP_BG} stroke={REP} strokeWidth={3} />
      <text x={472} y={177} textAnchor="middle" className="px-dl" style={{ fontSize: 20 }}>c</text>
      <text x={472} y={228} textAnchor="middle" className="px-ds" fill={REP}>one fixed vector</text>
      <text x={472} y={244} textAnchor="middle" className="px-ds" fill={REP}>= the bottleneck</text>
      <Arrow d={`M502 170 H ${dx(0) - 2}`} c="arR" />
      {dIn.map((t, i) => (
        <g key={i}>
          <Tok x={dx(i) + 30} y={292} t={t} w={72} c={i ? "#fff" : "#eef2f8"} />
          <Arrow d={`M${dx(i) + 30} 276 V 197`} c="arD" w={1.4} />
          <Box x={dx(i)} y={145} w={60} h={50} fill={DEC_BG} stroke={DEC} label={"s" + "₁₂₃₄₅"[i]} />
          {i > 0 && <Arrow d={`M${dx(i - 1) + 60} 170 H ${dx(i) - 2}`} c="arD" />}
          <Arrow d={`M${dx(i) + 30} 143 V 98`} c="arD" w={1.4} />
          <Tok x={dx(i) + 30} y={80} t={dOut[i]} w={72} c={DEC_BG} s={DEC} />
          {i < 4 && <path d={`M${dx(i) + 66} 80 C ${dx(i) + 84} 80, ${dx(i) + 82} 240, ${dx(i + 1) + 6} 278`} fill="none" stroke={DEC} strokeWidth={1} strokeDasharray="3 4" opacity={0.55} />}
        </g>
      ))}
      <text x={dx(2) + 30} y={330} textAnchor="middle" className="px-ds">dotted: each output becomes the next input (at test time)</text>
    </svg>
  );
}

/* ───────────────────────── 3. Bahdanau attention */
function Attention() {
  const toks = ["the", "black", "cat", "sleeps"], a = [0.06, 0.10, 0.80, 0.04];
  const hx = (i: number) => 40 + i * 120, sumX = 300, sumY = 165;
  return (
    <svg viewBox="0 0 940 370" className="px-svg" role="img" aria-label="Additive attention: four encoder states h1 to h4 are weighted by alphas 0.06, 0.10, 0.80, 0.04 and summed into context c_t, which updates decoder state s_t to output chat.">
      <Defs />
      {toks.map((t, i) => (
        <g key={t}>
          <Box x={hx(i)} y={280} w={96} h={46} fill={ENC_BG} stroke={ENC} label={"h" + "₁₂₃₄"[i]} sub={t} />
          <path d={`M${hx(i) + 48} 278 C ${hx(i) + 48} 230, ${sumX} 220, ${sumX} ${sumY + 20}`} fill="none" stroke={REP} strokeWidth={1 + a[i] * 12} opacity={0.35 + a[i] * 0.65} />
          <g transform={`translate(${hx(i) + 48 + (sumX - hx(i) - 48) * 0.28}, ${248})`}>
            <rect x={-26} y={-12} width={52} height={22} rx={11} fill="#fff" stroke={REP} />
            <text textAnchor="middle" y={4} className="px-dt" style={{ fontSize: 12.5 }}>α={a[i].toFixed(2)}</text>
          </g>
        </g>
      ))}
      <circle cx={sumX} cy={sumY} r={20} fill={REP_BG} stroke={REP} strokeWidth={2.5} />
      <text x={sumX} y={sumY + 7} textAnchor="middle" className="px-dl" style={{ fontSize: 22 }}>Σ</text>
      <Arrow d={`M${sumX} ${sumY - 22} V 96`} c="arR" />
      <Box x={sumX - 60} y={48} w={120} h={46} fill={REP_BG} stroke={REP} label="cₜ" sub="Σ αₜ,ᵢ hᵢ" />
      <Arrow d={`M${sumX + 62} 71 H 506`} c="arR" />
      <Box x={510} y={44} w={230} h={54} fill={DEC_BG} stroke={DEC} label="sₜ = f(sₜ₋₁, yₜ₋₁, cₜ)" fs={14} />
      <Arrow d="M742 71 H 800" c="arD" />
      <Tok x={850} y={71} t="chat" c={DEC_BG} s={DEC} w={90} />
      <text x={850} y={108} textAnchor="middle" className="px-ds">yₜ</text>
      <Box x={600} y={290} w={140} h={44} fill={DEC_BG} stroke={DEC} label="sₜ₋₁" sub="decoder state" />
      <Arrow d="M670 288 V 100" c="arD" dash />
      <Box x={540} y={168} w={360} h={58} fill="#fff" stroke={MUTE} label="score every hᵢ against sₜ₋₁" sub="eₜ,ᵢ = vᵀ tanh(W sₜ₋₁ + U hᵢ),  αₜ = softmax(eₜ)" fs={14} />
      <Arrow d="M600 290 C 560 270, 540 250, 560 228" c="arM" w={1.3} />
      <Arrow d="M538 205 C 460 210, 420 228, 380 232" c="arM" w={1.3} dash />
      <text x={470} y={198} textAnchor="middle" className="px-ds">weights</text>
    </svg>
  );
}

/* ───────────────────────── 4. Alignment heatmap (interactive) */
const SRC = ["the", "black", "cat", "sleeps"], TGT = ["le", "chat", "noir", "dort"];
const W = [[0.86, 0.05, 0.06, 0.03], [0.06, 0.10, 0.80, 0.04], [0.04, 0.78, 0.14, 0.04], [0.02, 0.03, 0.07, 0.88]];
function Alignment() {
  const [row, setRow] = useState(1);
  const cs = 78, ox = 120, oy = 70;
  return (
    <div>
      <svg viewBox="0 0 470 420" className="px-svg sq" role="img" aria-label="Attention alignment matrix between English source and French target. Chat attends to cat, noir attends to black.">
        {SRC.map((s, j) => <text key={s} x={ox + j * cs + cs / 2} y={oy - 14} textAnchor="middle" className="px-dt">{s}</text>)}
        <text x={ox + 2 * cs} y={24} textAnchor="middle" className="px-cap" fill={ENC}>source (encoder)</text>
        <text x={22} y={oy + 2 * cs} textAnchor="middle" className="px-cap" fill={DEC} transform={`rotate(-90 22 ${oy + 2 * cs})`}>target (decoder)</text>
        {TGT.map((t, i) => (
          <g key={t} className="px-hit" onClick={() => setRow(i)} role="button" tabIndex={0} onKeyDown={e => e.key === "Enter" && setRow(i)}>
            <text x={ox - 12} y={oy + i * cs + cs / 2 + 5} textAnchor="end" className="px-dt" style={{ fontWeight: i === row ? 700 : 400 }}>{t}</text>
            {W[i].map((v, j) => (
              <g key={j}>
                <rect x={ox + j * cs + 2} y={oy + i * cs + 2} width={cs - 4} height={cs - 4} rx={8}
                  fill={`rgba(59,76,202,${0.06 + v * 0.94})`} stroke={i === row ? DEC : "transparent"} strokeWidth={3} />
                <text x={ox + j * cs + cs / 2} y={oy + i * cs + cs / 2 + 5} textAnchor="middle" className="px-dt" fill={v > 0.45 ? "#fff" : INK}>{v.toFixed(2)}</text>
              </g>
            ))}
          </g>
        ))}
      </svg>
      <div className="px-readout">
        <Tex src={`c_{\\text{${TGT[row]}}} = ${W[row].map((v, j) => `${v.toFixed(2)}\\,h_{\\text{${SRC[j]}}}`).join(" + ")}`} />
        <div className="px-ds2">Row sum = {W[row].reduce((a, b) => a + b, 0).toFixed(2)} · strongest source word: <b>{SRC[W[row].indexOf(Math.max(...W[row]))]}</b> · click another row</div>
      </div>
    </div>
  );
}

/* ───────────────────────── 5. Transformer (interactive) */
type TB = { id: string; label: string; x: number; y: number; w: number; h: number; side: "enc" | "dec" | "out" };
const TBLOCKS: TB[] = [
  { id: "inemb", label: "Input embedding", x: 70, y: 650, w: 220, h: 38, side: "enc" },
  { id: "pe", label: "+ positional encoding", x: 70, y: 600, w: 220, h: 32, side: "enc" },
  { id: "esa", label: "Multi-head self-attention", x: 80, y: 515, w: 200, h: 44, side: "enc" },
  { id: "an", label: "Add & Norm", x: 80, y: 472, w: 200, h: 28, side: "enc" },
  { id: "ffn", label: "Feed-forward", x: 80, y: 412, w: 200, h: 44, side: "enc" },
  { id: "an2", label: "Add & Norm", x: 80, y: 369, w: 200, h: 28, side: "enc" },
  { id: "outemb", label: "Output embedding", x: 450, y: 650, w: 220, h: 38, side: "dec" },
  { id: "pe2", label: "+ positional encoding", x: 450, y: 600, w: 220, h: 32, side: "dec" },
  { id: "msa", label: "Masked self-attention", x: 460, y: 515, w: 200, h: 44, side: "dec" },
  { id: "an3", label: "Add & Norm", x: 460, y: 472, w: 200, h: 28, side: "dec" },
  { id: "xa", label: "Cross-attention", x: 460, y: 412, w: 200, h: 44, side: "dec" },
  { id: "an4", label: "Add & Norm", x: 460, y: 369, w: 200, h: 28, side: "dec" },
  { id: "ffn2", label: "Feed-forward", x: 460, y: 309, w: 200, h: 44, side: "dec" },
  { id: "an5", label: "Add & Norm", x: 460, y: 266, w: 200, h: 28, side: "dec" },
  { id: "lin", label: "Linear → |V| logits", x: 460, y: 196, w: 200, h: 36, side: "out" },
  { id: "sm", label: "Softmax", x: 460, y: 146, w: 200, h: 34, side: "out" },
];
const TDESC: Record<string, string> = {
  inemb: r`**Input embedding.** Each source token id becomes a learned vector $E[x_i]\in\mathbb R^{512}$, multiplied by $\sqrt{d_{\text{model}}}$. Output shape $(B,n,512)$.`,
  pe: r`**Positional encoding.** Attention is order-blind, so a position vector is *added*: $PE_{(pos,2i)}=\sin(pos/10000^{2i/d})$, $PE_{(pos,2i+1)}=\cos(pos/10000^{2i/d})$.`,
  esa: r`**Encoder self-attention.** $Q,K,V$ all come from the encoder's own previous layer. Every source token attends to every other (only padding masked): $\operatorname{softmax}(QK^{\top}/\sqrt{d_k})V$, weights of shape $n\times n$ per head.`,
  an: r`**Add & Norm.** Residual connection plus layer normalisation: $\operatorname{LN}(x+\operatorname{Sublayer}(x))$. The residual path lets gradients bypass the sub-layer, like the LSTM's additive cell.`,
  an2: r`**Add & Norm** after the FFN. The output of the final encoder layer, $H\in\mathbb R^{n\times 512}$, is the **memory** the decoder reads.`,
  ffn: r`**Position-wise feed-forward.** $\operatorname{FFN}(x)=\max(0,xW_1+b_1)W_2+b_2$ with $512\to2048\to512$, applied to each token independently. About two thirds of an encoder layer's parameters.`,
  outemb: r`**Output embedding.** The target sequence **shifted right** — $\langle\text{bos}\rangle, y_1,\dots,y_{m-1}$ — embedded the same way. This is teacher forcing.`,
  pe2: r`**Positional encoding** for target positions, identical formula to the encoder side.`,
  msa: r`**Masked self-attention.** The decoder attends to its own previous positions only. A causal mask adds $-\infty$ to scores where $j>i$, so after softmax future weights are exactly $0$. Weights: $m\times m$.`,
  an3: r`**Add & Norm** around masked self-attention.`,
  xa: r`**Cross-attention** — the bridge between the halves. Queries come from the **decoder** ($Q = SW^Q$); keys and values come from the **encoder output** ($K = HW^K,\ V = HW^V$). Weights: $m\times n$ — each target position distributes attention over the source. This is Bahdanau attention, made multi-head and repeated in every decoder layer.`,
  an4: r`**Add & Norm** around cross-attention.`,
  ffn2: r`**Feed-forward** in the decoder: same shape as the encoder's ($512\to2048\to512$), separate weights.`,
  an5: r`**Add & Norm.** The decoder stack is repeated $N=6$ times; every layer re-reads the same encoder memory $H$.`,
  lin: r`**Linear projection** from $d_{\text{model}}=512$ to vocabulary logits $z\in\mathbb R^{|\mathcal V|}$. Often weight-tied with the embedding matrix.`,
  sm: r`**Softmax** → $p(y_t\mid y_{<t},x)$. Training: cross-entropy against $y^\star_t$ at every position in parallel. Inference: pick / sample the next token, append it, repeat.`,
};
function r(s: TemplateStringsArray) { return String.raw(s); }
function Transformer() {
  const [sel, setSel] = useState("xa");
  const col = (b: TB) => b.side === "enc" ? [ENC_BG, ENC] : b.side === "dec" ? [DEC_BG, DEC] : ["#eef2f8", MUTE];
  const isAN = (id: string) => id.startsWith("an");
  return (
    <div className="px-tf">
      <svg viewBox="0 0 740 770" className="px-svg tall" role="img" aria-label="Encoder-decoder Transformer: encoder stack of self-attention and feed-forward layers; decoder stack of masked self-attention, cross-attention reading the encoder output, and feed-forward; then linear and softmax.">
        <Defs />
        <rect x={52} y={352} width={256} height={222} rx={16} fill="none" stroke={ENC} strokeDasharray="6 5" />
        <rect x={432} y={250} width={256} height={324} rx={16} fill="none" stroke={DEC} strokeDasharray="6 5" />
        <text x={30} y={470} className="px-dl" fill={ENC} textAnchor="middle">N×</text>
        <text x={712} y={420} className="px-dl" fill={DEC} textAnchor="middle">N×</text>
        <text x={60} y={344} className="px-cap" fill={ENC}>ENCODER</text>
        <text x={440} y={243} className="px-cap" fill={DEC}>DECODER</text>
        {/* inputs */}
        <text x={180} y={735} textAnchor="middle" className="px-dt">the · black · cat · sleeps</text>
        <text x={180} y={754} textAnchor="middle" className="px-ds">source tokens</text>
        <text x={560} y={735} textAnchor="middle" className="px-dt">⟨bos⟩ · le · chat · noir</text>
        <text x={560} y={754} textAnchor="middle" className="px-ds">target, shifted right</text>
        <Arrow d="M180 718 V 690" c="arE" /><Arrow d="M560 718 V 690" c="arD" />
        {/* encoder vertical flow */}
        <Arrow d="M180 650 V 634" c="arE" /><Arrow d="M180 600 V 561" c="arE" />
        <Arrow d="M180 515 V 502" c="arE" /><Arrow d="M180 472 V 458" c="arE" /><Arrow d="M180 412 V 399" c="arE" />
        {/* encoder QKV fan */}
        <path d="M180 580 H 120 V 561 M180 580 H 240 V 561" fill="none" stroke={ENC} strokeWidth={1.3} />
        {/* residuals encoder */}
        <path d="M180 586 H 300 V 486 H 282" fill="none" stroke={MUTE} strokeWidth={1.2} strokeDasharray="4 3" />
        <path d="M180 466 H 300 V 383 H 282" fill="none" stroke={MUTE} strokeWidth={1.2} strokeDasharray="4 3" />
        {/* decoder vertical flow */}
        <Arrow d="M560 650 V 634" c="arD" /><Arrow d="M560 600 V 561" c="arD" />
        <Arrow d="M560 515 V 502" c="arD" /><Arrow d="M560 472 V 458" c="arD" />
        <Arrow d="M560 412 V 399" c="arD" /><Arrow d="M560 369 V 355" c="arD" /><Arrow d="M560 309 V 296" c="arD" />
        <Arrow d="M560 266 V 234" c="arD" /><Arrow d="M560 196 V 182" c="arD" /><Arrow d="M560 146 V 112" c="arD" />
        <text x={560} y={100} textAnchor="middle" className="px-dt">{"p(yₜ | y<ₜ, x)"}</text>
        <path d="M560 580 H 500 V 561 M560 580 H 620 V 561" fill="none" stroke={DEC} strokeWidth={1.3} />
        <path d="M560 586 H 680 V 486 H 662" fill="none" stroke={MUTE} strokeWidth={1.2} strokeDasharray="4 3" />
        <path d="M560 466 H 680 V 383 H 662" fill="none" stroke={MUTE} strokeWidth={1.2} strokeDasharray="4 3" />
        <path d="M560 363 H 680 V 280 H 662" fill="none" stroke={MUTE} strokeWidth={1.2} strokeDasharray="4 3" />
        {/* encoder memory → cross attention K,V */}
        <path d="M180 369 V 300 H 380 V 446" fill="none" stroke={REP} strokeWidth={3} />
        <Arrow d="M380 446 H 476 V 458" c="arR" w={3} />
        <Arrow d="M380 446 H 520 V 458" c="arR" w={3} />
        <text x={280} y={292} textAnchor="middle" className="px-ds" fill={REP}>encoder output H (memory)</text>
        <text x={420} y={476} textAnchor="middle" className="px-dt" fill={REP} style={{ fontSize: 13 }}>K, V</text>
        <text x={612} y={478} textAnchor="middle" className="px-dt" fill={DEC} style={{ fontSize: 13 }}>Q</text>
        {TBLOCKS.map(b => {
          const [f, s] = col(b);
          return <Box key={b.id} x={b.x} y={b.y} w={b.w} h={b.h} fill={b.id === "xa" ? REP_BG : isAN(b.id) ? "#fff" : f} stroke={b.id === "xa" ? REP : s}
            label={b.label} fs={isAN(b.id) ? 12.5 : 14} r={8} onClick={() => setSel(b.id)} active={sel === b.id} />;
        })}
      </svg>
      <div className="px-tfdesc" aria-live="polite"><Rich text={TDESC[sel]} /><small>Click any block in the diagram.</small></div>
    </div>
  );
}

/* ───────────────────────── 6. Masks */
function Grid({ x, y, rows, cols, allowed, title, sub }: { x: number; y: number; rows: string[]; cols: string[]; allowed: (i: number, j: number) => boolean; title: string; sub: string }) {
  const c = 30;
  return (
    <g>
      <text x={x + (cols.length * c) / 2} y={y - 62} textAnchor="middle" className="px-dl" style={{ fontSize: 14 }}>{title}</text>
      <text x={x + (cols.length * c) / 2} y={y - 44} textAnchor="middle" className="px-ds">{sub}</text>
      {cols.map((t, j) => <text key={j} x={x + j * c + c / 2} y={y - 8} textAnchor="start" className="px-ds" transform={`rotate(-45 ${x + j * c + c / 2} ${y - 8})`}>{t}</text>)}
      {rows.map((t, i) => (
        <g key={i}>
          <text x={x - 8} y={y + i * c + c / 2 + 4} textAnchor="end" className="px-ds">{t}</text>
          {cols.map((_, j) => {
            const ok = allowed(i, j);
            return <rect key={j} x={x + j * c + 2} y={y + i * c + 2} width={c - 4} height={c - 4} rx={5} fill={ok ? "rgba(59,76,202,.75)" : "#fff"} stroke={ok ? ENC : LINE} />;
          })}
        </g>
      ))}
    </g>
  );
}
function Masks() {
  const src = ["the", "black", "cat", "sleeps", "⟨pad⟩"], tgt = ["⟨bos⟩", "le", "chat", "noir"];
  return (
    <svg viewBox="0 0 980 330" className="px-svg" role="img" aria-label="Three attention masks: encoder self-attention blocks the pad column; decoder self-attention is lower triangular; cross-attention blocks only the source pad column.">
      <Grid x={90} y={110} rows={src} cols={src} allowed={(_, j) => j < 4} title="Encoder self-attention" sub="padding mask · n × n" />
      <Grid x={450} y={110} rows={tgt} cols={tgt} allowed={(i, j) => j <= i} title="Decoder masked self-attention" sub="causal mask · m × m" />
      <Grid x={760} y={110} rows={tgt} cols={src} allowed={(_, j) => j < 4} title="Cross-attention" sub="source padding mask · m × n" />
      <g transform="translate(330 300)">
        <rect width={18} height={18} rx={4} fill="rgba(59,76,202,.75)" /><text x={26} y={14} className="px-ds">score kept (+0)</text>
        <rect x={160} width={18} height={18} rx={4} fill="#fff" stroke={LINE} /><text x={186} y={14} className="px-ds">score set to −∞ → weight 0</text>
      </g>
    </svg>
  );
}

/* ───────────────────────── 7. Cross-attention numeric pipeline (HTML so the math is KaTeX) */
function CrossAttn() {
  const a = [0.4011, 0.1978, 0.4011];
  const stages = [
    { t: "1 · Dot products", m: r`q\cdot k_i = [\,1,\;0,\;1\,]` },
    { t: "2 · Scale by √dₖ", m: r`\tfrac{q\cdot k_i}{\sqrt2} = [\,0.707,\;0,\;0.707\,]` },
    { t: "3 · Softmax", m: r`\alpha = [\,0.401,\;0.198,\;0.401\,]` },
    { t: "4 · Weighted sum", m: r`\textstyle\sum_i \alpha_i v_i = [\,1.604,\;0.797\,]` },
  ];
  return (
    <div className="px-pipe" role="img" aria-label="Cross-attention computation in four stages.">
      {stages.map((s, i) => (
        <div key={i} className="px-stage">
          <div className="px-stage-t">{s.t}</div>
          <Tex src={s.m} />
          {i === 2 && <div className="px-bars">{a.map((v, j) => <div key={j}><i style={{ height: v * 120 }} /><span>k{"₁₂₃"[j]}</span></div>)}</div>}
        </div>
      ))}
    </div>
  );
}

/* ───────────────────────── 8. Beam search */
function Beam() {
  const N = (x: number, y: number, t: string, s: string, kind: "keep" | "drop" | "best" | "greedy") => {
    const fill = kind === "best" ? REP_BG : kind === "greedy" ? DEC_BG : kind === "drop" ? "#f3f5f9" : "#fff";
    const stroke = kind === "best" ? REP : kind === "greedy" ? DEC : kind === "drop" ? LINE : ENC;
    return (<g opacity={kind === "drop" ? 0.6 : 1}>
      <rect x={x - 58} y={y - 20} width={116} height={40} rx={10} fill={fill} stroke={stroke} strokeWidth={kind === "best" ? 2.6 : 1.5} />
      <text x={x} y={y - 1} textAnchor="middle" className="px-dt">{t}</text>
      <text x={x} y={y + 14} textAnchor="middle" className="px-ds">{s}</text></g>);
  };
  return (
    <svg viewBox="0 0 900 330" className="px-svg" role="img" aria-label="Beam search tree with width 2. Greedy chooses A then cat for total -1.4; beam search keeps The and finds The cat with total -1.0.">
      <Defs />
      <text x={70} y={28} textAnchor="middle" className="px-cap">t = 0</text><text x={310} y={28} textAnchor="middle" className="px-cap">t = 1 (keep 2)</text><text x={600} y={28} textAnchor="middle" className="px-cap">t = 2 (keep 2)</text>
      <Arrow d="M128 170 C 200 170, 200 90, 250 90" c="arD" w={2.4} />
      <Arrow d="M128 170 H 250" c="arR" w={2.4} />
      <Arrow d="M128 170 C 200 170, 200 260, 250 260" c="arM" dash />
      <Arrow d="M368 90 C 440 90, 460 60, 540 60" c="arD" w={2.4} />
      <Arrow d="M368 90 C 440 90, 460 120, 540 120" c="arM" />
      <Arrow d="M368 170 C 440 170, 460 200, 540 200" c="arR" w={2.4} />
      <Arrow d="M368 170 C 440 170, 460 260, 540 260" c="arM" />
      {N(70, 170, "⟨bos⟩", "0.0", "keep")}
      {N(310, 90, "A", "−0.5", "greedy")}
      {N(310, 170, "The", "−0.7", "keep")}
      {N(310, 260, "An", "−2.1  pruned", "drop")}
      {N(600, 60, "A cat", "−0.5 −0.9 = −1.4", "greedy")}
      {N(600, 120, "A dog", "−0.5 −1.2 = −1.7", "drop")}
      {N(600, 200, "The cat", "−0.7 −0.3 = −1.0", "best")}
      {N(600, 260, "The dog", "−0.7 −0.8 = −1.5", "drop")}
      <g transform="translate(700 70)">
        <rect width={180} height={86} rx={10} fill="#fff" stroke={LINE} />
        <rect x={12} y={14} width={14} height={14} rx={3} fill={DEC_BG} stroke={DEC} /><text x={34} y={26} className="px-ds">greedy path: −1.4</text>
        <rect x={12} y={38} width={14} height={14} rx={3} fill={REP_BG} stroke={REP} /><text x={34} y={50} className="px-ds">beam (k=2) best: −1.0</text>
        <rect x={12} y={62} width={14} height={14} rx={3} fill="#f3f5f9" stroke={LINE} /><text x={34} y={74} className="px-ds">pruned hypothesis</text>
      </g>
    </svg>
  );
}

/* ───────────────────────── 9. Family (HTML) */
function Family() {
  const rows = [
    ["Translation / summarisation", "text tokens", "Transformer encoder", "Transformer decoder", "text", "T5, BART, MarianMT"],
    ["Speech recognition", "log-Mel spectrogram", "conv + Transformer", "text decoder + task tokens", "transcript", "Whisper"],
    ["Image captioning / OCR", "image patches", "CNN or ViT", "text decoder (cross-attn)", "caption", "Show-Attend-Tell, TrOCR"],
    ["Segmentation / denoising", "image", "conv downsampling", "conv upsampling + skips", "mask / image", "U-Net"],
    ["Generative latent model", "data x", "q_φ(z | x)", "p_θ(x | z)", "reconstruction / sample", "VAE"],
  ];
  return (
    <div className="px-family" role="table" aria-label="Encoder-decoder family across modalities">
      {rows.map(r => (
        <div key={r[0]} className="px-frow" role="row">
          <div className="px-ftask" role="cell"><b>{r[0]}</b><small>{r[5]}</small></div>
          <span className="px-fin" role="cell">{r[1]}</span><span className="px-farr">→</span>
          <span className="px-fenc" role="cell">{r[2]}</span><span className="px-farr">→</span>
          <span className="px-frep" role="cell">Z</span><span className="px-farr">→</span>
          <span className="px-fdec" role="cell">{r[3]}</span><span className="px-farr">→</span>
          <span className="px-fout" role="cell">{r[4]}</span>
        </div>
      ))}
    </div>
  );
}

/* ───────────────────────── 10. Shapes (HTML lanes with KaTeX) */
function Shapes() {
  const enc = [["source ids", "(B,\\,n)"], ["embed + PE", "(B,\\,n,\\,512)"], ["self-attn weights", "(B,\\,8,\\,n,\\,n)"], ["memory H", "(B,\\,n,\\,512)"]];
  const dec = [["target ids", "(B,\\,m)"], ["embed + PE", "(B,\\,m,\\,512)"], ["masked self-attn", "(B,\\,8,\\,m,\\,m)"], ["cross-attn", "(B,\\,8,\\,m,\\,n)"], ["decoder out", "(B,\\,m,\\,512)"], ["logits", "(B,\\,m,\\,|\\mathcal V|)"]];
  const lane = (xs: string[][], cls: string) => (
    <div className={"px-lane " + cls}>{xs.map(([t, s], i) => (
      <Fragment key={i}><div className="px-shape"><small>{t}</small><Tex src={s} /></div>{i < xs.length - 1 && <span className="px-sarr">→</span>}</Fragment>
    ))}</div>
  );
  return (
    <div className="px-shapes" role="img" aria-label="Tensor shapes through the encoder and decoder. Cross-attention has shape batch by heads by m by n.">
      <div className="px-lanehead enc">Encoder · runs once · ×6 layers</div>
      {lane(enc, "enc")}
      <div className="px-memlink">memory <Tex src="H" /> → keys & values of every decoder layer's cross-attention ↓</div>
      <div className="px-lanehead dec">Decoder · ×6 layers · one step per output token at inference</div>
      {lane(dec, "dec")}
    </div>
  );
}

export function Diagram({ id }: { id: DiagramId }) {
  switch (id) {
    case "overview": return <Overview />;
    case "rnn": return <RNN />;
    case "attention": return <Attention />;
    case "alignment": return <Alignment />;
    case "transformer": return <Transformer />;
    case "masks": return <Masks />;
    case "crossattn": return <CrossAttn />;
    case "beam": return <Beam />;
    case "family": return <Family />;
    case "shapes": return <Shapes />;
  }
}
