/**
 * Offline tutor brain. Used when no live model is configured (or the live call fails).
 * 1. Hand-written answers for the questions students ask most about encoder–decoders.
 * 2. Otherwise, retrieval over the lesson itself: the best-matching chapter is explained back.
 * Answers use the same rich syntax as content.ts, so math is rendered by KaTeX.
 */
import { SECTIONS, type Quiz, type Section } from "./content";

export type TutorAnswer = { text: string; section?: string; follow: string[]; quiz?: Quiz; source: "local" | "live" };

const r = String.raw;
type Intent = { re: RegExp; section?: string; text: string; follow: string[] };

const INTENTS: Intent[] = [
  {
    re: /cross.?attention|queries come from|where do (the )?(q|queries|keys|values)/i, section: "transformer",
    text: r`Cross-attention is the bridge between the two halves. It is ordinary scaled dot-product attention, but the inputs come from **different sequences**:

$$
\operatorname{CrossAttn}(S,H) = \operatorname{softmax}\!\Big(\frac{(SW^Q)(HW^K)^{\top}}{\sqrt{d_k}}\Big)\,HW^V
$$

- **Queries** come from the decoder states $S\in\mathbb R^{m\times d}$ — "what do I need right now to write the next word?"
- **Keys and values** come from the encoder output $H\in\mathbb R^{n\times d}$ — "here is what each source token offers".
- The weight matrix is $m\times n$: one distribution over the source for every target position.

**Connection:** this is Bahdanau attention from Chapter 6, made multi-head and repeated in *every* decoder layer. **Where it stops:** Bahdanau scored with the *previous* decoder state through an MLP; the Transformer uses a scaled dot product of learned projections.`,
    follow: ["Work through cross-attention with numbers", "Why divide by the square root of d_k?"],
  },
  {
    re: /sqrt|square root|√|scal(e|ing) (by|factor)|d_?k/i, section: "transformer",
    text: r`Because dot products grow with dimension. If the entries of $q$ and $k$ are independent with mean $0$ and variance $1$:

$$
\operatorname{Var}(q^{\top}k)=\sum_{j=1}^{d_k}\operatorname{Var}(q_j k_j)=d_k \quad\Rightarrow\quad \operatorname{std}(q^{\top}k)=\sqrt{d_k}
$$

With $d_k=64$ typical scores have magnitude around $8$. Softmax of numbers that far apart is almost one-hot, and its gradient $\partial \alpha_i/\partial z_j = \alpha_i(\mathbf 1[i=j]-\alpha_j)$ is then nearly zero everywhere — learning stalls. Dividing by $\sqrt{d_k}$ brings the variance back to $1$.

**Analogy:** turning down the gain on an amplifier so the signal stops clipping. **Where it stops:** it is a fixed constant, not learned; some models add a learnable temperature instead.`,
    follow: ["What does softmax saturation mean?", "Quiz me"],
  },
  {
    re: /bottleneck|single (context )?vector|long sentence|fixed.?(length|size)/i, section: "bottleneck",
    text: r`Classic seq2seq hands the decoder exactly one vector, $c=h_n\in\mathbb R^{d}$, no matter how long the input is. Two things go wrong:

1. **Capacity:** information in the source grows with $n$, but $c$ does not. Cho et al. (2014) saw BLEU fall steeply for long sentences.
2. **Gradient path:** the first word reaches $c$ only through $n-1$ recurrent steps, so $\big\|\partial h_n/\partial h_1\big\|$ behaves like a product of $n-1$ Jacobians and tends to vanish.

Attention fixes both: $c_t=\sum_i\alpha_{t,i}h_i$ keeps all $n$ vectors and gives each source token a **one-step** path to every output.`,
    follow: ["How does attention fix the bottleneck?", "Show me the alignment matrix"],
  },
  {
    re: /teacher forc|shift(ed)? right|exposure bias|scheduled sampling/i, section: "training",
    text: r`**Teacher forcing** means that during training the decoder's input at step $t$ is the *reference* token $y^\star_{t-1}$, not its own prediction. Concretely you feed the target shifted right — $\langle\text{bos}\rangle, y^\star_1,\dots,y^\star_{m-1}$ — and ask it to predict $y^\star_1,\dots,y^\star_m$:

$$
\mathcal L = -\frac1m\sum_{t=1}^{m}\log p_\theta\big(y^\star_t\mid y^\star_{<t},x\big)
$$

Why: every step becomes an independent classification, so (with a causal mask) all $m$ steps train **in parallel**, and early mistakes don't derail learning.

**The catch — exposure bias:** at test time the model conditions on its *own* outputs, which it never practised on. One early error can push it into unfamiliar states. Remedies: scheduled sampling, sequence-level training, label smoothing, and simply larger models.`,
    follow: ["What does the causal mask do?", "Why label smoothing?"],
  },
  {
    re: /mask|causal|look ahead|future token|minus infinity|-inf/i, section: "masks",
    text: r`A mask is added to the attention scores **before** softmax:

$$
\operatorname{softmax}\!\Big(\frac{QK^{\top}}{\sqrt{d_k}}+M\Big),\qquad M_{ij}=\begin{cases}0 & j\le i\\ -\infty & j>i\end{cases}
$$

Because $e^{-\infty}=0$, future positions get weight exactly $0$ and each row still sums to $1$. Zeroing weights *after* softmax would break that normalisation.

- **Decoder self-attention:** causal mask — position $t$ sees only $\le t$. Without it, the model could copy the answer from the next input position and learn nothing.
- **Encoder self-attention and cross-attention:** only a *padding* mask — the whole source is visible.`,
    follow: ["Why can training run in parallel?", "What would break without the mask?"],
  },
  {
    re: /beam|greedy|decod(e|ing) strateg|length penalty|sampling|top.?p|temperature|nucleus/i, section: "inference",
    text: r`Exact search over $|\mathcal V|^m$ outputs is impossible, so we approximate $\arg\max_y\sum_t\log p(y_t\mid y_{<t},x)$:

- **Greedy:** $\arg\max$ each step. Fast, but can commit to a locally good token that leads nowhere.
- **Beam search (width $k$):** keep the $k$ best prefixes by cumulative log-probability. In the slide's example greedy ends at $-1.4$, beam ($k=2$) finds "The cat" at $-1.0$.
- **Length penalty:** raw log-probs only decrease with length, so beams favour short outputs. GNMT divides by $lp(Y)=\frac{(5+|Y|)^{\alpha}}{6^{\alpha}}$.
- **Sampling** (temperature, top-$k$, top-$p$) for open-ended text where diversity matters more than the single most likely output.`,
    follow: ["What is the KV cache?", "Why does beam search prefer short sentences?"],
  },
  {
    re: /kv.?cache|cache|run the encoder (once|again)|inference speed|faster/i, section: "inference",
    text: r`Two things are reused during generation:

1. **Encoder output.** The encoder runs **once**. Each decoder layer's cross-attention keys and values, $K=HW^K$ and $V=HW^V$, are computed once and reused for every generated token.
2. **Decoder self-attention KV cache.** Because of the causal mask, keys and values of earlier positions never change. Store them, and at step $t$ compute Q/K/V only for the new token. Per-step attention cost drops from $O(t^2d)$ to $O(td)$.

Memory is the price: the cache stores $2\times L\times t\times d$ numbers per sequence.`,
    follow: ["How does beam search work?", "Compare RNN and Transformer cost"],
  },
  {
    re: /positional|position|word order|sinus|rope/i, section: "transformer",
    text: r`Attention is **permutation-equivariant**: shuffle the input tokens and the outputs shuffle the same way. Without extra information "dog bites man" and "man bites dog" look identical. So the original Transformer adds a position vector to each embedding:

$$
PE_{(pos,2i)}=\sin\!\Big(\frac{pos}{10000^{2i/d}}\Big),\qquad PE_{(pos,2i+1)}=\cos\!\Big(\frac{pos}{10000^{2i/d}}\Big)
$$

Each pair of dimensions rotates at a different frequency, so $PE_{pos+k}$ is a fixed linear function (a rotation) of $PE_{pos}$ — relative offsets are easy to learn. Alternatives: learned absolute embeddings, T5's relative position bias, rotary embeddings (RoPE).

**Where the connection stops:** adding a vector to an embedding sounds like it would blur the meaning — in high dimensions the model learns to keep "what" and "where" in largely separate subspaces.`,
    follow: ["What is cross-attention?", "Show the Transformer diagram"],
  },
  {
    re: /gpt|bert|decoder.?only|encoder.?only|t5|bart|when should i use/i, section: "family",
    text: r`| Family | Example | Sees the input… | Good for |
|---|---|---|---|
| Encoder-only | BERT | bidirectionally | classification, retrieval, tagging |
| Decoder-only | GPT | causally, as a prompt | open-ended generation, chat |
| Encoder–decoder | T5, BART, Whisper | bidirectionally, then cross-attends | translation, summarisation, speech→text |

Pick an encoder–decoder when the **input and output are different things** (different language, different modality), when inputs are long relative to outputs (the input is encoded once, bidirectionally), or when you want a separate pretrained encoder. Decoder-only models can also translate by treating the source as a prompt — they trade the architectural split for simplicity and scale.`,
    follow: ["How does Whisper use this?", "Is a VAE an encoder-decoder?"],
  },
  {
    re: /autoencoder|vae|variational|u-?net|whisper|caption|modalit/i, section: "family",
    text: r`The same encode → represent → decode pattern shows up everywhere:

- **Whisper:** audio spectrogram → conv + Transformer encoder → text decoder with task tokens.
- **Captioning / OCR:** CNN or ViT encoder → text decoder via cross-attention.
- **U-Net:** convolutional encoder/decoder with **skip connections** between matching resolutions — a spatial cousin of attention's fix for the bottleneck.
- **Autoencoder / VAE:** the target is the input itself. A VAE maximises the ELBO:

$$
\log p_\theta(x)\ \ge\ \mathbb E_{q_\phi(z\mid x)}[\log p_\theta(x\mid z)] - \mathrm{KL}\big(q_\phi(z\mid x)\,\|\,p(z)\big)
$$

**Where the resemblance stops:** in an autoencoder the bottleneck is the goal; in translation it was a flaw that attention removed.`,
    follow: ["When should I use encoder-decoder instead of decoder-only?", "Summarise the whole topic"],
  },
  {
    re: /lstm|gru|vanilla rnn|vanishing|revers(e|ing|ed) the source/i, section: "rnn",
    text: r`A vanilla RNN's gradient through $k$ steps multiplies $k$ Jacobians $\operatorname{diag}(\tanh')W_{hh}$, so it shrinks or explodes geometrically. The LSTM adds an **additive** memory path:

$$
c_i = f_i\odot c_{i-1} + \iota_i\odot\tilde c_i
$$

When the forget gate $f_i\approx 1$, gradients flow back nearly unchanged — the same idea residual connections bring to Transformers.

**Source reversal** (Sutskever et al., 2014): feeding "cats love I" puts the first source word right next to the first target word in time, creating short dependencies that are easier to learn early. Bidirectional encoders and then attention made the trick unnecessary.`,
    follow: ["Why does a single context vector fail?", "Show the RNN seq2seq diagram"],
  },
  {
    re: /param(eter)?s?( count)?|how many weights|65 ?m|size of the model/i, section: "shapes",
    text: r`For the base model ($d=512$, $d_{ff}=2048$):

$$
P_{\text{enc}} = \underbrace{4d^2+4d}_{\text{MHA}} + \underbrace{2dd_{ff}+d_{ff}+d}_{\text{FFN}} + \underbrace{4d}_{\text{2 LN}} = 3{,}152{,}384
$$

$$
P_{\text{dec}} = 2(4d^2+4d) + (2dd_{ff}+d_{ff}+d) + 6d = 4{,}204{,}032
$$

Six of each gives $44{,}138{,}496$; a shared $37{,}000\times512$ embedding adds $18{,}944{,}000$, ≈ **63M** in total — close to the paper's reported 65M. The decoder layer is bigger because it has **two** attention blocks (masked self + cross).`,
    follow: ["Walk me through the tensor shapes", "Where does the quadratic cost come from?"],
  },
  {
    re: /shape|dimension|tensor|\(b, ?n/i, section: "shapes",
    text: r`Follow one batch ($B$ sentences, source length $n$, target length $m$, $d=512$, $h=8$):

- Encoder: ids $(B,n)$ → embeddings $(B,n,512)$ → per-head $Q,K,V$ $(B,8,n,64)$ → self-attn weights $(B,8,n,n)$ → memory $H$ $(B,n,512)$.
- Decoder: ids $(B,m)$ → $(B,m,512)$ → masked self-attn weights $(B,8,m,m)$ → **cross-attn weights $(B,8,m,n)$** → $(B,m,512)$ → logits $(B,m,|\mathcal V|)$.

The key insight: the encoder output is **one vector per source token**, and cross-attention is the only place where $m$ and $n$ meet.`,
    follow: ["How many parameters does it have?", "What exactly is cross-attention?"],
  },
  {
    re: /complexit|quadratic|o\(n|cost|faster than rnn|rnn vs|compare/i, section: "compare",
    text: r`Per layer (Vaswani et al., 2017):

| Layer | Compute | Sequential ops | Path length |
|---|---|---|---|
| Recurrent | $O(nd^2)$ | $O(n)$ | $O(n)$ |
| Self-attention | $O(n^2d)$ | $O(1)$ | $O(1)$ |

Self-attention is cheaper whenever $n<d$ (most sentences with $d=512$), and crucially it has **no sequential dependency**, so GPUs can process all positions at once. The price is memory quadratic in length — the reason long-document models use sparse, windowed or linear attention.`,
    follow: ["What is the KV cache?", "Summarise the whole topic"],
  },
  {
    re: /softmax|probabilit(y|ies) (vs|or) weight|attention weight/i, section: "attention",
    text: r`Softmax turns any real-valued scores into a distribution: $\alpha_i = e^{z_i}/\sum_j e^{z_j}$, all positive, summing to $1$.

In the **output layer** those numbers are predictions: "probability the next token is *chat*". In **attention** they are *mixing weights*: "how much of $v_i$ goes into this context vector". Same function, different role.

Two consequences worth remembering: softmax is **soft** — every position gets some weight (in the numeric example the orthogonal key still gets $19.8\%$) — and it is **shift-invariant**, $\operatorname{softmax}(z+c)=\operatorname{softmax}(z)$, which is why adding $-\infty$ masks works cleanly.`,
    follow: ["Work through cross-attention with numbers", "Why divide by the square root of d_k?"],
  },
  {
    re: /zip|compress/i, section: "core",
    text: r`Only partly. In an **autoencoder** the decoder reconstructs the input, so "compress then decompress" is accurate. In translation the decoder produces a *different* sequence, so $Z$ is not a compressed copy of $x$ — it is whatever representation makes the *decoder's* task easiest, discovered by end-to-end training.

And in modern models there is no compression in size at all: the encoder outputs **one $512$-dimensional vector per input token**. The "compression" picture is a relic of 2014 seq2seq — and its single vector was exactly the bottleneck attention removed.`,
    follow: ["Why does a single context vector fail?", "What is cross-attention?"],
  },
  {
    re: /feed.?forward|ffn|layer.?norm|residual|add ?& ?norm|pre.?norm|post.?norm/i, section: "transformer",
    text: r`Each Transformer sub-layer is wrapped in a residual connection and layer normalisation.

- **FFN:** $\operatorname{FFN}(x)=\max(0,xW_1+b_1)W_2+b_2$, $512\to2048\to512$, applied to each position independently. Attention mixes information *between* tokens; the FFN transforms it *within* a token.
- **Residual:** $x + \operatorname{Sublayer}(x)$ gives gradients a direct path, like the LSTM's additive cell.
- **LayerNorm:** $\operatorname{LN}(x)=\gamma\odot\frac{x-\mu}{\sqrt{\sigma^2+\epsilon}}+\beta$, normalising each token's features.
- **Post-norm** (original): $\operatorname{LN}(x+\operatorname{Sub}(x))$. **Pre-norm** (most modern models): $x+\operatorname{Sub}(\operatorname{LN}(x))$ — more stable for deep stacks, less dependent on warm-up.`,
    follow: ["How many parameters does it have?", "Show the PyTorch code"],
  },
  {
    re: /summar|everything|whole topic|recap|tl;?dr|in \d+ sentences/i, section: "summary",
    text: r`1. An encoder–decoder models $p(y\mid x)=\prod_t p(y_t\mid y_{<t},x)$: **read** the input into vectors, then **write** the output one token at a time.
2. 2014 seq2seq squeezed the source into one vector $c=h_n$ — simple, but a bottleneck for long inputs.
3. 2015 attention computed a fresh context per step, $c_t=\sum_i\alpha_{t,i}h_i$, a learned soft alignment.
4. 2017 Transformers replaced recurrence with self-attention, causal masking and **cross-attention** in every decoder layer, making training fully parallel.
5. Train with teacher forcing and cross-entropy; decode with beam search or sampling, reusing the encoder output and a KV cache.`,
    follow: ["What should I learn next?", "Quiz me"],
  },
  {
    re: /learn next|what next|after this|unlock/i, section: "summary",
    text: r`According to your concept graph, *Encoder–Decoder Architecture* unlocks:

- **Attention mechanism** and **Cross-attention** — you have the foundations; the next step is multi-head attention in depth.
- **T5** — text-to-text pretraining with span corruption.
- Related branches: **Autoencoders → VAEs → latent diffusion**, where U-Net (an encoder–decoder with skips) is the denoiser.

I'd suggest cross-attention next: it is the piece of this lesson that every later architecture reuses.`,
    follow: ["What exactly is cross-attention?", "Is a VAE an encoder-decoder?"],
  },
];

const STOP = new Set("a an the is are was were be to of in on for and or what why how does do i me my it this that with from by as at can you your explain tell about please into than then which".split(" "));
const words = (s: string) => s.toLowerCase().replace(/[^a-z0-9\s-]/g, " ").split(/\s+/).filter(w => w.length > 2 && !STOP.has(w));

function retrieve(q: string): Section | undefined {
  const qs = words(q);
  if (!qs.length) return undefined;
  let best: Section | undefined, bestScore = 0;
  for (const s of SECTIONS) {
    const title = words(s.title + " " + s.kicker), lead = words(s.lead + " " + s.bullets.join(" ")), body = words(s.body);
    let score = 0;
    for (const w of qs) {
      const stem = w.slice(0, 6);
      score += 4 * title.filter(t => t.startsWith(stem)).length + 2 * lead.filter(t => t.startsWith(stem)).length + 0.3 * body.filter(t => t.startsWith(stem)).length;
    }
    if (score > bestScore) { bestScore = score; best = s; }
  }
  return bestScore >= 2 ? best : undefined;
}

export function explainSection(s: Section): string {
  return [
    `**${s.title}.** ${s.lead}`,
    s.bullets.map(b => "- " + b).join("\n"),
    s.hero?.t === "math" ? s.hero.latex.map(l => `$$\n${l}\n$$`).join("\n\n") : "",
    s.hero ? `*Figure:* ${s.hero.caption}` : "",
  ].filter(Boolean).join("\n\n");
}

let quizIdx = 0;
export function localAnswer(q: string, current: Section): TutorAnswer {
  const text = q.trim();
  if (/quiz|test me|check me|question for me/i.test(text)) {
    const pool = SECTIONS.flatMap(s => s.quiz ?? []);
    const quiz = pool[quizIdx++ % pool.length];
    return { text: "Here's one. Pick the answer you would defend:", quiz, follow: ["Another question", "Explain this slide"], source: "local" };
  }
  if (/another (one|question)/i.test(text)) return localAnswer("quiz", current);
  if (/this slide|explain (this|it)|current (slide|chapter)|what am i looking at/i.test(text)) {
    return { text: explainSection(current) + "\n\nAsk me about any symbol or step on this slide.", section: current.id, follow: current.ask ?? [], source: "local" };
  }
  if (/numbers|by hand|worked example|example/i.test(text) && !/real.?world/i.test(text)) {
    const s = SECTIONS.find(x => x.id === "crossattn")!;
    return { text: s.body, section: s.id, follow: ["Why does the orthogonal key still get 20% weight?", "Show the matrix form"], source: "local" };
  }
  if (/diagram|show (me )?the (transformer|rnn|alignment)/i.test(text)) {
    const id = /rnn/i.test(text) ? "rnn" : /align/i.test(text) ? "alignment" : "transformer";
    const s = SECTIONS.find(x => x.id === id)!;
    return { text: `Opening **${s.title}**. ${s.hero?.caption ?? ""}`, section: s.id, follow: s.ask ?? [], source: "local" };
  }
  if (/code|pytorch|implement/i.test(text)) {
    const s = SECTIONS.find(x => x.id === "code")!;
    return { text: `Here is the core of it — the full file is on the **${s.title}** slide.\n\n~~~python\n${s.code!.code.slice(s.code!.code.indexOf("class Seq2SeqTransformer"), s.code!.code.indexOf("# ---- one")).trim()}\n~~~`, section: s.id, follow: ["Why multiply embeddings by sqrt(d)?", "What does weight tying save?"], source: "local" };
  }
  for (const it of INTENTS) if (it.re.test(text)) return { text: it.text, section: it.section, follow: it.follow, source: "local" };
  const s = retrieve(text);
  if (s) return { text: `The most relevant part of the lesson is **${s.kicker}**.\n\n` + explainSection(s), section: s.id, follow: s.ask ?? [], source: "local" };
  return {
    text: "I'm running in offline mode, so I answer from this lesson's material. I couldn't match that question to a chapter — try rephrasing with a concept name (*attention*, *mask*, *beam search*, *teacher forcing*…), or pick one of these:",
    follow: ["Explain this slide", "What exactly is cross-attention?", "Why does a single context vector fail?", "Quiz me"],
    source: "local",
  };
}
