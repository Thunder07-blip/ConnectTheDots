/**
 * Encoder–Decoder presentation: the complete theory, written once and used three ways:
 *  1. the slide deck (title, lead, bullets, hero visual),
 *  2. the detailed report (everything, including `body`, `code` and `quiz`),
 *  3. the tutor's grounding context (serialised by `theoryAsText()` for the live model).
 *
 * Text fields use a small "rich" syntax rendered by Rich.tsx:
 *   $inline$ and $$display$$ LaTeX (rendered by KaTeX), **bold**, *italic*, `code`,
 *   "### " subheadings, "- " / "1. " lists, "> " callouts, | pipe | tables |, ~~~ fenced code ~~~.
 * Bodies are String.raw so LaTeX backslashes stay intact.
 */

export type DiagramId =
  | "overview" | "rnn" | "attention" | "alignment" | "transformer" | "masks" | "crossattn" | "beam" | "family" | "shapes";

export type Hero =
  | { t: "diagram"; id: DiagramId; caption: string }
  | { t: "math"; latex: string[]; caption: string };

export type Quiz = { q: string; options: string[]; correct: number; why: string };

export type Section = {
  id: string;
  kicker: string;
  title: string;
  lead: string;
  bullets: string[];
  hero?: Hero;
  body: string;
  code?: { title: string; code: string };
  quiz?: Quiz[];
  ask?: string[]; // suggested tutor questions for this slide
};

const r = String.raw;

export const TOPIC = {
  title: "Encoder–Decoder Architectures",
  subtitle: "From sequence-to-sequence RNNs to attention and the Transformer",
  prerequisites: ["Embeddings", "Recurrent neural networks", "Matrix multiplication", "Softmax"],
  unlocks: ["Attention mechanism", "Cross-attention", "T5 / BART", "Whisper", "U-Net"],
};

export const SECTIONS: Section[] = [
  // ───────────────────────────────────────────── 1
  {
    id: "intro",
    kicker: "Chapter 1 · The problem",
    title: "Mapping one sequence to another",
    lead: r`Translation, summarisation, speech recognition and captioning share one shape: an input $x_{1:n}$ of one length must become an output $y_{1:m}$ of a *different, unknown* length.`,
    bullets: [
      r`A plain feed-forward network maps a fixed-size vector to a fixed-size vector, so it cannot express "read 7 words, write 9".`,
      r`We want a model of the **conditional distribution** $p(y_{1:m}\mid x_{1:n})$, factorised one token at a time.`,
      r`The encoder–decoder split gives us exactly that: **read everything first, then write step by step.**`,
    ],
    hero: {
      t: "math",
      latex: [
        r`p_\theta(y_{1:m}\mid x_{1:n}) \;=\; \prod_{t=1}^{m} p_\theta\!\left(y_t \,\middle|\, y_{<t},\; x_{1:n}\right)`,
      ],
      caption: "The chain rule of probability turns sequence generation into a sequence of next-token classifications, each conditioned on the whole input.",
    },
    body: r`### Why this problem is hard
Most supervised learning you have met so far is *fixed-shape*: an image of $224\times224$ pixels goes in, a vector of 1000 class scores comes out. Sequence transduction breaks that assumption twice. First, the input length $n$ varies from example to example (a 3-word sentence, a 60-word sentence). Second, the output length $m$ also varies, and it is **not known in advance** — the model itself has to decide when to stop.

Classic statistical machine translation handled this with hand-built pipelines: phrase tables, alignment models, a separate language model and a reordering model. The encoder–decoder idea (Sutskever, Vinyals & Le, 2014; Cho et al., 2014) replaced the whole pipeline with **one differentiable network trained end-to-end** on (source, target) pairs.

### The probabilistic framing
We never predict the whole output at once. Using the chain rule of probability, any joint distribution over a sequence can be written exactly as a product of conditionals:

$$
p(y_1,\dots,y_m\mid x) = p(y_1\mid x)\,p(y_2\mid y_1,x)\,p(y_3\mid y_1,y_2,x)\cdots p(y_m\mid y_{<m},x)
$$

Each factor is just a **classification over the vocabulary** $\mathcal V$ (often $|\mathcal V|\approx 32{,}000$ sub-word tokens). So a sequence model is "a classifier that is called $m$ times, each time with more context". The special token $\langle\text{eos}\rangle$ ("end of sequence") is part of the vocabulary; generating it is how the model decides the output length.

### Two roles, two networks
- The **encoder** $f_\phi$ reads $x_{1:n}$ and produces a representation $Z = f_\phi(x_{1:n})$. It can look at the entire input in any direction — it is never asked to predict anything about the future.
- The **decoder** $g_\psi$ produces the distribution of the next output token given the representation and the tokens generated so far: $p(y_t\mid y_{<t},x) = g_\psi(y_{<t}, Z)$.

> **Connection to what you know.** You already know *next-token prediction*: a language model computes $p(y_t\mid y_{<t})$. A decoder is exactly that language model, with one extra input — the encoder's summary of the source. **Where the connection stops:** a pure language model has nothing to "translate from"; the decoder's job is not to continue the text, but to stay faithful to $Z$.`,
    ask: ["Why can't a normal feed-forward network do translation?", "What does the chain rule have to do with decoding?"],
  },

  // ───────────────────────────────────────────── 2
  {
    id: "core",
    kicker: "Chapter 2 · The core idea",
    title: "Encode → Represent → Decode",
    lead: r`Split the job in two: an **encoder** turns the input into a representation $Z$; a **decoder** turns $Z$ into the output, one token at a time, feeding its own predictions back in.`,
    bullets: [
      r`**Encoder** $f_\phi: \mathcal X^n \to \mathbb R^{n\times d}$ (or $\mathbb R^{d}$): reads the whole input, bidirectionally.`,
      r`**Representation** $Z$: a single vector (classic seq2seq) or one vector per input position (attention models).`,
      r`**Decoder** $g_\psi$: an *autoregressive* conditional language model — output at step $t$ becomes input at step $t{+}1$.`,
      r`Trained **end-to-end**: gradients of the output loss flow back through the decoder *into* the encoder.`,
    ],
    hero: { t: "diagram", id: "overview", caption: "The generic encoder–decoder. The dashed loop is what makes decoding autoregressive: each generated token is fed back as the next input." },
    body: r`### The three components
**1. Encoder.** Takes source tokens $x_1,\dots,x_n$, embeds them ($e_i = E[x_i]\in\mathbb R^{d}$, where $E$ is a learned embedding matrix) and processes them into hidden states $h_1,\dots,h_n$. In an RNN encoder, $h_i$ summarises $x_{1:i}$; in a bidirectional RNN or Transformer encoder, every $h_i$ summarises the *whole* sentence from the point of view of position $i$.

**2. The intermediate representation.** This is the interface between the two halves, and the history of the architecture is largely the history of this interface:

| Generation | What the decoder receives | Consequence |
|---|---|---|
| Seq2seq (2014) | one fixed vector $c = h_n$ | information bottleneck for long inputs |
| Attention (2015) | all states $h_{1:n}$, re-weighted per step | dynamic, soft alignment |
| Transformer (2017) | all states $h_{1:n}$, via multi-head cross-attention in every decoder layer | fully parallel training |

**3. Decoder.** At step $t$ it receives the previous token $y_{t-1}$ (at $t=1$, a special $\langle\text{bos}\rangle$ "beginning of sequence" token) plus its own state and the encoder representation, and outputs a probability vector over the vocabulary:

$$
p(y_t\mid y_{<t},x) = \operatorname{softmax}\!\big(W_o\,s_t + b_o\big),\qquad W_o\in\mathbb R^{|\mathcal V|\times d}
$$

### Why split at all?
- **Asymmetric information access.** The encoder may look at every input token at once (the input is fully known). The decoder must not look at future *output* tokens, because at inference time they do not exist yet.
- **Modularity.** The encoder can be any modality — text, audio spectrogram, image patches — as long as it emits vectors of width $d$. The decoder does not care where those vectors came from. This is why the same pattern powers translation (text→text), Whisper (audio→text) and image captioning (pixels→text).
- **Reuse.** A pretrained encoder (e.g. a vision backbone) can be plugged in and only the decoder trained, or vice versa.

### End-to-end training
Both halves share one loss — the negative log-likelihood of the reference output:

$$
\mathcal L(\phi,\psi) = -\sum_{t=1}^{m}\log p_{\phi,\psi}\big(y_t^{\star}\mid y^{\star}_{<t},x\big)
$$

There is no separate "encoder loss". The encoder learns to produce whatever representation makes the decoder's job easiest — a representation that is *discovered*, not designed.

> **Where the "compression" analogy stops.** It is tempting to think of the encoder as a zip file and the decoder as unzip. That is only true for autoencoders, whose target is the input itself. In translation the decoder produces a *different* sequence; $Z$ is not a compressed copy of $x$ but a task-shaped summary of what the decoder will need.`,
    ask: ["Is the encoder just compressing the input like a zip file?", "Why is the decoder not allowed to see future tokens?"],
  },

  // ───────────────────────────────────────────── 3
  {
    id: "rnn",
    kicker: "Chapter 3 · Seq2seq with RNNs",
    title: "The original: an RNN reads, another RNN writes",
    lead: r`The 2014 seq2seq model ran an LSTM over the source, kept only its **final hidden state** $c=h_n$, and initialised a second LSTM with it to generate the target.`,
    bullets: [
      r`Encoder recurrence: $h_i = f(h_{i-1}, e_i)$; the context is just the last state $c = h_n$.`,
      r`Decoder recurrence: $s_t = f'(s_{t-1}, y_{t-1}, c)$, then softmax over the vocabulary.`,
      r`LSTM / GRU gates are what make gradients survive the long unroll.`,
      r`Practical trick from the original paper: **reverse the source** to shorten early dependencies.`,
    ],
    hero: { t: "diagram", id: "rnn", caption: "Seq2seq unrolled through time on “I love cats” → “J’aime les chats”. Everything the decoder knows about the source must pass through the single vector c." },
    body: r`### Encoder equations
With a vanilla RNN, each step mixes the new token embedding into the running state:

$$
h_i = \tanh\!\big(W_{xh}\,e_i + W_{hh}\,h_{i-1} + b_h\big),\qquad h_0 = \mathbf 0
$$

A vanilla RNN's gradient through $k$ steps contains the product $\prod_{j}\operatorname{diag}(\tanh'(\cdot))\,W_{hh}$, which shrinks (or explodes) geometrically with $k$. That is why the original systems used **LSTMs**:

$$
\begin{aligned}
f_i &= \sigma(W_f[h_{i-1};e_i]+b_f) &&\text{forget gate}\\
\iota_i &= \sigma(W_\iota[h_{i-1};e_i]+b_\iota) &&\text{input gate}\\
o_i &= \sigma(W_o[h_{i-1};e_i]+b_o) &&\text{output gate}\\
\tilde c_i &= \tanh(W_c[h_{i-1};e_i]+b_c) &&\text{candidate}\\
c_i &= f_i\odot c_{i-1} + \iota_i\odot \tilde c_i &&\text{cell (additive path)}\\
h_i &= o_i\odot\tanh(c_i)
\end{aligned}
$$

The cell update is **additive** ($c_i = f_i\odot c_{i-1}+\dots$), so when the forget gate is near 1 the gradient flows back almost unchanged — the same idea that residual connections later bring to Transformers.

### Decoder equations
The decoder is a second LSTM with its own weights. It is initialised from the encoder ($s_0 = c = h_n$, sometimes through a small linear layer), and at each step reads the previous *output* token:

$$
s_t = \operatorname{LSTM}\big(s_{t-1},\; E_y[y_{t-1}]\big),\qquad
p(y_t\mid y_{<t},x)=\operatorname{softmax}(W_o s_t+b_o)
$$

Cho et al. (2014) additionally fed $c$ into *every* decoder step ($s_t = f(s_{t-1}, y_{t-1}, c)$) so the source summary could not be "forgotten" during long outputs.

### Details from the original systems
- **Deep stacks.** Sutskever et al. used 4-layer LSTMs with 1000 units per layer and 1000-dimensional embeddings.
- **Source reversal.** Feeding "cats love I" instead of "I love cats" puts the first source word right next to the first target word in time, creating short-range dependencies that are easier to learn early in training.
- **Bidirectional encoders.** Later systems ran one RNN left-to-right and another right-to-left and concatenated: $h_i = [\overrightarrow{h_i};\overleftarrow{h_i}]$, so every $h_i$ sees the whole sentence.

### Cost profile
Each step depends on the previous one, so an RNN encoder needs $O(n)$ **sequential** operations of cost $O(d^2)$ each. That sequential dependency — not the arithmetic — is what makes RNNs slow on GPUs, and it is the limitation the Transformer removes.

> **Connection:** if you know RNNs as "a for-loop with learned weights", seq2seq is simply *two* for-loops: the first returns its final state, the second starts from it. **Where it stops:** the decoder loop's input at step $t$ is its own previous output, which creates a train/test mismatch we will meet as *exposure bias*.`,
    code: {
      title: "seq2seq_lstm.py",
      code: `import torch, torch.nn as nn

class Seq2Seq(nn.Module):
    def __init__(self, src_vocab, tgt_vocab, d=512, layers=2):
        super().__init__()
        self.src_emb = nn.Embedding(src_vocab, d)
        self.tgt_emb = nn.Embedding(tgt_vocab, d)
        self.encoder = nn.LSTM(d, d, layers, batch_first=True)
        self.decoder = nn.LSTM(d, d, layers, batch_first=True)
        self.out = nn.Linear(d, tgt_vocab)           # W_o

    def forward(self, src, tgt_in):                 # src: (B, n)   tgt_in: (B, m)
        _, (h, c) = self.encoder(self.src_emb(src)) # keep ONLY the final state = context
        dec, _ = self.decoder(self.tgt_emb(tgt_in), (h, c))  # decoder starts from it
        return self.out(dec)                        # (B, m, |V|) logits`,
    },
    ask: ["Why did they reverse the source sentence?", "Why LSTM instead of a vanilla RNN?"],
  },

  // ───────────────────────────────────────────── 4
  {
    id: "training",
    kicker: "Chapter 4 · Training",
    title: "Teacher forcing and the cross-entropy objective",
    lead: r`During training the decoder is fed the **ground-truth** previous token, not its own guess. That makes every step an independent classification problem — fast, stable, and fully parallel in a Transformer.`,
    bullets: [
      r`Loss = average negative log-likelihood of each reference token: $\mathcal L = -\frac1m\sum_t \log p(y^\star_t\mid y^\star_{<t},x)$.`,
      r`**Teacher forcing**: decoder input is the target shifted right by one ($\langle\text{bos}\rangle, y^\star_1,\dots,y^\star_{m-1}$).`,
      r`**Exposure bias**: at test time the model sees its own (possibly wrong) tokens, a distribution it never trained on.`,
      r`Fixes: scheduled sampling, label smoothing, sequence-level training — and simply bigger, better models.`,
    ],
    hero: {
      t: "math",
      latex: [
        r`\mathcal L_{\text{NLL}} = -\frac{1}{m}\sum_{t=1}^{m}\log p_\theta\big(y^\star_t \mid y^\star_{<t},\,x\big)`,
        r`\mathcal L_{\text{LS}} = -\frac{1}{m}\sum_{t=1}^{m}\sum_{k\in\mathcal V} q_t(k)\,\log p_\theta(k\mid\cdot),\quad q_t = (1-\varepsilon)\,\mathbf 1[y^\star_t] + \tfrac{\varepsilon}{|\mathcal V|}`,
      ],
      caption: "Top: maximum-likelihood objective with teacher forcing. Bottom: the label-smoothed version used by the original Transformer (ε = 0.1).",
    },
    body: r`### Shifting the target right
Take the target "J’aime les chats". After tokenisation and adding special tokens:

| position $t$ | 1 | 2 | 3 | 4 | 5 |
|---|---|---|---|---|---|
| decoder **input** | ⟨bos⟩ | J’ | aime | les | chats |
| decoder **target** | J’ | aime | les | chats | ⟨eos⟩ |

The input row is the target row shifted one position to the right. At every position the model is asked: *given the source and the correct prefix, what comes next?* Because every prefix is known in advance, all five predictions can be computed **in one forward pass** (in a Transformer, using a causal mask — Chapter 7).

### Cross-entropy, written out
For one position, the model outputs logits $z\in\mathbb R^{|\mathcal V|}$ and probabilities $p=\operatorname{softmax}(z)$, $p_k = e^{z_k}/\sum_j e^{z_j}$. Cross-entropy against a one-hot target $y^\star$ is $-\log p_{y^\star}$. Its gradient with respect to the logits is beautifully simple:

$$
\frac{\partial\,(-\log p_{y^\star})}{\partial z_k} = p_k - \mathbf 1[k=y^\star]
$$

so the model pushes up the correct logit by $(1-p_{y^\star})$ and pushes every wrong logit down by its own probability. This is the error signal that flows back through the decoder and into the encoder.

### Perplexity
The usual intrinsic metric is perplexity, the exponential of the average NLL: $\operatorname{PPL} = \exp(\mathcal L_{\text{NLL}})$. A perplexity of 4 means the model is, on average, as uncertain as if it were choosing uniformly among 4 tokens.

### Label smoothing
Instead of a one-hot target, the original Transformer used $q_t = (1-\varepsilon)\,\text{one-hot} + \varepsilon/|\mathcal V|$ with $\varepsilon = 0.1$. It hurts perplexity slightly (the model is trained to be less certain) but improves BLEU, because over-confident models become brittle under beam search.

### Exposure bias
Teacher forcing means the decoder only ever conditions on *correct* prefixes. At inference it conditions on its *own* prefixes, and one early mistake can push it into states never seen in training, where errors compound. Mitigations:
- **Scheduled sampling** (Bengio et al., 2015): with probability $p$ (increased over training) feed the model's own sampled token instead of the reference.
- **Sequence-level objectives**: minimum-risk training or reinforcement learning on BLEU/ROUGE.
- **Scale and data**: in practice, large Transformers trained with teacher forcing generalise well enough that exposure bias is a second-order issue.

> **Connection:** teacher forcing is like learning to drive with an instructor who grabs the wheel after every mistake — you practise each manoeuvre from a correct position. **Where it stops:** on your first solo drive nobody corrects you, and that gap is exposure bias.`,
    ask: ["What is teacher forcing, simply?", "Why does label smoothing help BLEU but hurt perplexity?"],
  },

  // ───────────────────────────────────────────── 5
  {
    id: "bottleneck",
    kicker: "Chapter 5 · The bottleneck",
    title: "One vector cannot hold a whole paragraph",
    lead: r`Classic seq2seq squeezes a source of any length into a single $d$-dimensional vector. Cho et al. (2014) observed translation quality falling sharply as sentences got longer.`,
    bullets: [
      r`Capacity of $c\in\mathbb R^{d}$ is **fixed**, while information in $x_{1:n}$ grows with $n$.`,
      r`Early source tokens must survive $n$ recurrent updates to reach $c$ — gradients and information both decay.`,
      r`Every decoder step sees the **same** summary, even though each output word depends on different source words.`,
      r`The fix: let the decoder look back at **all** encoder states and choose, per step — *attention*.`,
    ],
    hero: {
      t: "math",
      latex: [
        r`c = h_n = f\big(f(\cdots f(f(h_0,e_1),e_2)\cdots),\,e_n\big)\;\in\;\mathbb R^{d}`,
        r`\frac{\partial h_n}{\partial h_1}=\prod_{i=2}^{n}\frac{\partial h_i}{\partial h_{i-1}}\quad\Rightarrow\quad \Big\|\tfrac{\partial h_n}{\partial h_1}\Big\|\lesssim \gamma^{\,n-1}`,
      ],
      caption: "The whole source is folded into one vector; the influence of early tokens on it is a product of n−1 Jacobians, which shrinks when their norms are below 1 (γ < 1).",
    },
    body: r`### An information-theoretic way to see it
Suppose $c$ has $d=1000$ dimensions stored in 32-bit floats. In principle that is a lot of bits, but the network cannot use them as an arbitrary lossless code — the decoder must be able to *read* the information back with smooth, learned functions. Empirically, a single vector is enough for short sentences and degrades for long ones. Cho et al. (2014) showed that BLEU of RNN encoder–decoders dropped markedly as source length grew past roughly 20 words, while phrase-based systems held up — the first strong evidence of a bottleneck.

### A gradient way to see it
The context $c=h_n$ depends on the first token only through a chain of $n-1$ recurrent steps. Its sensitivity is a product of Jacobians:

$$
\frac{\partial h_n}{\partial e_1} = \Big(\prod_{i=2}^{n} J_i\Big)\frac{\partial h_1}{\partial e_1},\qquad J_i = \frac{\partial h_i}{\partial h_{i-1}}
$$

If the typical spectral norm of $J_i$ is $\gamma<1$, this product shrinks like $\gamma^{n-1}$ — vanishing gradients. LSTMs soften this but do not eliminate it.

### A linguistic way to see it
When translating "the **cat** sat on the **mat**" into French, producing *chat* depends mostly on *cat* and producing *tapis* mostly on *mat*. A single static $c$ forces the decoder to recover, at each step, *which part* of the summary matters now. That is the job attention takes over explicitly.

> **Analogy:** reading a whole chapter, closing the book, and then writing a translation from memory, versus translating with the book open and glancing back at the relevant sentence each time. **Where the analogy stops:** attention does not "glance" at one place; it takes a soft weighted average over *every* position, at every step.`,
    ask: ["Why does a single context vector fail on long sentences?", "Is the bottleneck a gradient problem or a capacity problem?"],
  },

  // ───────────────────────────────────────────── 6
  {
    id: "attention",
    kicker: "Chapter 6 · Attention",
    title: "Bahdanau attention: a fresh context for every output word",
    lead: r`Instead of one $c$, compute a **different context $c_t$ at every decoder step**, as a weighted average of all encoder states. The weights are learned soft alignments.`,
    bullets: [
      r`**Score** each source position against the current decoder state: $e_{t,i} = a(s_{t-1}, h_i)$.`,
      r`**Normalise** with softmax: $\alpha_{t,i} = \exp(e_{t,i})/\sum_j \exp(e_{t,j})$ — non-negative, sums to 1.`,
      r`**Blend**: $c_t = \sum_i \alpha_{t,i}\,h_i$, then feed $c_t$ into the decoder step.`,
      r`The matrix $\alpha$ is an interpretable **alignment** between source and target words.`,
    ],
    hero: { t: "diagram", id: "attention", caption: "Additive (Bahdanau) attention at decoder step t. Line thickness = attention weight αₜ,ᵢ. The context cₜ is recomputed for every output token." },
    body: r`### The three steps, precisely
Bahdanau, Cho & Bengio (2015) used a bidirectional RNN encoder, so each annotation $h_i=[\overrightarrow{h_i};\overleftarrow{h_i}]$ describes the sentence "centred" on word $i$. For decoder step $t$:

$$
\begin{aligned}
e_{t,i} &= v_a^{\top}\tanh\!\big(W_a\,s_{t-1} + U_a\,h_i\big) && \text{(alignment score, an MLP)}\\[2pt]
\alpha_{t,i} &= \frac{\exp(e_{t,i})}{\sum_{j=1}^{n}\exp(e_{t,j})} && \text{(attention weights)}\\[2pt]
c_t &= \sum_{i=1}^{n}\alpha_{t,i}\,h_i && \text{(context vector)}\\[2pt]
s_t &= f\big(s_{t-1},\,y_{t-1},\,c_t\big) && \text{(decoder update)}
\end{aligned}
$$

Because $c_t$ is a direct weighted sum of every $h_i$, the gradient path from the loss at step $t$ to source token $i$ is now **one step long** (scaled by $\alpha_{t,i}$) instead of $n$ steps. The bottleneck and the vanishing path disappear together.

### Score functions (Luong et al., 2015)
| Name | Score $a(s,h)$ | Parameters |
|---|---|---|
| Dot | $s^{\top}h$ | none (needs equal sizes) |
| General (bilinear) | $s^{\top}W_a h$ | $W_a\in\mathbb R^{d\times d}$ |
| Additive / concat | $v_a^{\top}\tanh(W_a s + U_a h)$ | $W_a, U_a, v_a$ |
| Scaled dot (Transformer) | $s^{\top}h/\sqrt{d_k}$ | projections outside |

Luong et al. also distinguished **global** attention (all source positions) from **local** attention (a window around a predicted aligned position $p_t$), and used the *current* state $s_t$ rather than $s_{t-1}$.

### Reading the alignment matrix
Stacking $\alpha_{t,i}$ for all $t$ gives an $m\times n$ matrix. For language pairs with similar word order it is close to diagonal; where the target reorders words (English adjective–noun → French noun–adjective) the bright cells swap, showing the model has learned reordering **without ever being told** which words align. The next slide shows an illustrative example.

### Cost
Each decoder step now attends to all $n$ encoder states: $O(n\,d)$ per step, $O(m\,n\,d)$ per sentence. That quadratic-in-length term reappears — and becomes the dominant cost — in the Transformer.

> **Connection:** you know softmax turns scores into probabilities. Here those "probabilities" are not predictions of anything; they are **mixing weights** that decide how much of each source vector flows into $c_t$. **Where it stops:** attention weights are not a guaranteed explanation of the model's reasoning — research (Jain & Wallace, 2019) shows different weight patterns can yield the same output.`,
    ask: ["How is the attention weight different from a prediction probability?", "Dot vs additive attention — which should I use?"],
  },

  // ───────────────────────────────────────────── 7
  {
    id: "alignment",
    kicker: "Chapter 6b · Worked example",
    title: "Reading an alignment matrix",
    lead: r`Translating *“the black cat sleeps”* → *“le chat noir dort”*. Each row is one decoder step; each row's weights $\alpha_{t,\cdot}$ sum to 1. Notice the swap: French puts the adjective **after** the noun.`,
    bullets: [
      r`Row *chat* focuses on **cat** (0.80), row *noir* focuses on **black** (0.78) — learned reordering.`,
      r`Rows *le* and *dort* are near-diagonal: same word order in both languages.`,
      r`No alignment labels were ever given; the structure emerges from the translation loss alone.`,
      r`Weights here are **illustrative**, chosen to show the typical pattern.`,
    ],
    hero: { t: "diagram", id: "alignment", caption: "Illustrative attention weights αₜ,ᵢ (rows: target words being generated; columns: source words). Darker = more weight. Click a row to read its context vector." },
    body: r`### Computing one context vector by hand
Take the row for *chat* with weights $\alpha = (0.06,\,0.10,\,0.80,\,0.04)$ over source states $h_{\text{the}}, h_{\text{black}}, h_{\text{cat}}, h_{\text{sleeps}}$. Then

$$
c_{\text{chat}} = 0.06\,h_{\text{the}} + 0.10\,h_{\text{black}} + 0.80\,h_{\text{cat}} + 0.04\,h_{\text{sleeps}}
$$

i.e. $c$ is "mostly *cat*, with a little *black*" — exactly the information needed to produce the masculine noun *chat*. Note the small but non-zero weight on *black*: because the encoder is bidirectional, $h_{\text{cat}}$ already contains some information about its neighbours, and attention is rarely perfectly one-hot.

### Checking the weights are valid
Every row is a probability distribution: all entries in $[0,1]$ and $\sum_i \alpha_{t,i}=1$. For the *chat* row: $0.06+0.10+0.80+0.04 = 1.00$. Columns, by contrast, do **not** need to sum to 1 — one source word can be attended by several target words (e.g. a German compound noun translated into three English words) or by none (a dropped article).

### Diagnostics you can read from the matrix
- **Under-translation:** a source column that receives almost no weight across all rows suggests that word was dropped. *Coverage* models (Tu et al., 2016) add a penalty for this.
- **Over-translation:** a column that receives high weight in many rows can signal a repeated phrase.
- **Monotone vs. reordering:** diagonal structure ↔ similar word order; anti-diagonal blocks ↔ local reordering.`,
    ask: ["Why don't the columns need to sum to 1?", "What does a column with almost no weight mean?"],
  },

  // ───────────────────────────────────────────── 8
  {
    id: "transformer",
    kicker: "Chapter 7 · The Transformer",
    title: "Attention is all you need: the encoder–decoder Transformer",
    lead: r`Vaswani et al. (2017) removed recurrence entirely. Both halves become stacks of attention + feed-forward layers, and the decoder reads the encoder through **cross-attention** in *every* layer.`,
    bullets: [
      r`**Encoder layer** (×N): multi-head *self*-attention → Add & Norm → position-wise FFN → Add & Norm.`,
      r`**Decoder layer** (×N): *masked* self-attention → *cross*-attention to encoder output → FFN, each with Add & Norm.`,
      r`Order comes from **positional encodings** added to the embeddings — attention itself is permutation-equivariant.`,
      r`Base model: $N=6$, $d_{\text{model}}=512$, $h=8$ heads, $d_{ff}=2048$, ≈65M parameters.`,
    ],
    hero: { t: "diagram", id: "transformer", caption: "The encoder–decoder Transformer. Click any block to see what it computes. The encoder output feeds the K and V of cross-attention in every decoder layer." },
    body: r`### Scaled dot-product attention
Every attention block in the Transformer — self, masked self, and cross — computes the same function:

$$
\operatorname{Attention}(Q,K,V) = \operatorname{softmax}\!\left(\frac{QK^{\top}}{\sqrt{d_k}} + M\right)V
$$

with $Q\in\mathbb R^{m\times d_k}$, $K\in\mathbb R^{n\times d_k}$, $V\in\mathbb R^{n\times d_v}$ and an additive mask $M$ (entries $0$ or $-\infty$). Why divide by $\sqrt{d_k}$? If the components of $q$ and $k$ are independent with mean 0 and variance 1, then

$$
\operatorname{Var}(q^{\top}k) = \sum_{j=1}^{d_k}\operatorname{Var}(q_jk_j) = d_k
$$

so raw dot products have standard deviation $\sqrt{d_k}$. For $d_k=64$ that is 8 — large enough to push softmax into a near one-hot regime where gradients vanish. Dividing by $\sqrt{d_k}$ restores unit variance.

### Multi-head attention
Rather than one attention over $d_{\text{model}}$-dimensional vectors, project into $h$ lower-dimensional subspaces, attend in each, and concatenate:

$$
\begin{aligned}
\operatorname{head}_j &= \operatorname{Attention}\big(QW_j^{Q},\,KW_j^{K},\,VW_j^{V}\big),\quad W_j^{Q},W_j^{K},W_j^{V}\in\mathbb R^{d_{\text{model}}\times d_k}\\
\operatorname{MHA}(Q,K,V) &= \operatorname{Concat}(\operatorname{head}_1,\dots,\operatorname{head}_h)\,W^{O},\quad W^{O}\in\mathbb R^{hd_v\times d_{\text{model}}}
\end{aligned}
$$

With $d_k=d_v=d_{\text{model}}/h = 64$, the total cost equals a single full-width head, but the model can track several relations at once (syntax, coreference, position).

### The three kinds of attention in an encoder–decoder
| Block | Queries from | Keys & values from | Mask | Shape of weights |
|---|---|---|---|---|
| Encoder self-attention | encoder layer input | same | padding only | $n\times n$ |
| Decoder masked self-attention | decoder layer input | same | causal + padding | $m\times m$ |
| **Cross-attention** | decoder (after masked self-attn) | **final encoder output** | source padding | $m\times n$ |

Cross-attention is Bahdanau attention reborn: the decoder state asks a question (query), every encoder position answers (keys), and the answer is a weighted blend of encoder content (values).

### Position-wise feed-forward network
Applied identically and independently to every position:

$$
\operatorname{FFN}(x) = \max(0,\;xW_1 + b_1)\,W_2 + b_2,\qquad W_1\in\mathbb R^{512\times2048},\;W_2\in\mathbb R^{2048\times512}
$$

Attention moves information *between* positions; the FFN transforms information *within* a position. Roughly two thirds of each encoder layer's parameters live here.

### Residual connections and layer normalisation
Each sub-layer is wrapped as $\operatorname{LayerNorm}(x + \operatorname{Sublayer}(x))$ (the original "post-norm"). Most modern models use **pre-norm**, $x + \operatorname{Sublayer}(\operatorname{LayerNorm}(x))$, which trains more stably in deep stacks. LayerNorm normalises each token vector across its features:

$$
\operatorname{LN}(x) = \gamma\odot\frac{x-\mu}{\sqrt{\sigma^2+\epsilon}}+\beta,\qquad \mu=\tfrac1d\textstyle\sum_j x_j,\;\sigma^2=\tfrac1d\sum_j (x_j-\mu)^2
$$

### Positional encoding
Because attention treats its input as a set, the original model adds fixed sinusoids to the embeddings (which are also scaled by $\sqrt{d_{\text{model}}}$):

$$
PE_{(pos,\,2i)} = \sin\!\Big(\frac{pos}{10000^{2i/d_{\text{model}}}}\Big),\qquad
PE_{(pos,\,2i+1)} = \cos\!\Big(\frac{pos}{10000^{2i/d_{\text{model}}}}\Big)
$$

Each pair of dimensions is a rotation at a different frequency, so $PE_{pos+k}$ is a fixed linear function of $PE_{pos}$ — making relative offsets easy to learn. T5 instead uses learned relative position biases, and many modern models use rotary embeddings (RoPE).

### The output layer and weight tying
The last decoder layer's output goes through a linear layer to $|\mathcal V|$ logits and a softmax. The original model **shares** one matrix between the source embedding, the target embedding and this pre-softmax projection (possible because it used a joint BPE vocabulary of ≈37,000 tokens).`,
    ask: ["Why divide by the square root of d_k?", "What exactly is cross-attention?", "Pre-norm vs post-norm?"],
  },

  // ───────────────────────────────────────────── 9
  {
    id: "masks",
    kicker: "Chapter 7b · Masking",
    title: "Masks: who may attend to whom",
    lead: r`Masks are how one architecture enforces two different rules: the encoder sees everything, the decoder sees only the past. They are added to the scores **before** softmax.`,
    bullets: [
      r`**Causal mask** $M_{ij} = 0$ if $j\le i$, else $-\infty$ → after softmax, future weights are exactly 0.`,
      r`**Padding mask** hides the ⟨pad⟩ tokens used to batch sentences of different lengths.`,
      r`Cross-attention needs only the **source padding** mask: every decoder step may see the whole source.`,
      r`Causal masking is what lets teacher-forced training run all $m$ steps **in parallel**.`,
    ],
    hero: { t: "diagram", id: "masks", caption: "Allowed (filled) and blocked (empty) attention for a 5-token source with one pad, and a 4-token target. Rows are queries, columns are keys." },
    body: r`### Why $-\infty$ and not 0?
Masking happens on the *scores*. Setting a score to $-\infty$ makes $e^{-\infty}=0$, so after softmax that position gets exactly zero weight and the remaining weights still sum to 1:

$$
\operatorname{softmax}(z+M)_j = \frac{e^{z_j+M_j}}{\sum_k e^{z_k+M_k}} = \frac{e^{z_j}\,\mathbf 1[M_j=0]}{\sum_{k:\,M_k=0}e^{z_k}}
$$

Setting the *weights* to zero after softmax instead would break normalisation. In code a large negative number (e.g. $-10^9$, or the dtype's minimum) is used instead of a literal $-\infty$ to avoid NaNs when a whole row is masked.

### The causal mask enables parallel training
With teacher forcing (Chapter 4) the whole target prefix is known. The causal mask lets the decoder compute all $m$ positions in one matrix multiplication while guaranteeing that position $t$ uses only positions $\le t$:

$$
M^{\text{causal}} = \begin{pmatrix} 0 & -\infty & -\infty & -\infty\\ 0 & 0 & -\infty & -\infty\\ 0 & 0 & 0 & -\infty\\ 0 & 0 & 0 & 0 \end{pmatrix}
$$

Without it, position $t$ could simply copy $y_{t}$ from the input at position $t+1$ — perfect training loss, useless model.

### Padding
Sentences in a batch are padded to a common length. A padding mask sets the score to $-\infty$ for every *key* that is ⟨pad⟩, in encoder self-attention and in cross-attention. Queries at pad positions still produce (meaningless) outputs, which are simply ignored by the loss.`,
    ask: ["Why use minus infinity instead of zero?", "What would happen without the causal mask?"],
  },

  // ───────────────────────────────────────────── 10
  {
    id: "crossattn",
    kicker: "Chapter 8 · Worked example",
    title: "Cross-attention by hand, with real numbers",
    lead: r`One decoder query against three encoder positions, $d_k = 2$. Every number below is computed exactly — follow it with a calculator.`,
    bullets: [
      r`Query (from decoder): $q = [1,\,0]$.`,
      r`Keys (from encoder): $k_1=[1,0],\;k_2=[0,1],\;k_3=[1,1]$; values $v_1=[1,0],\;v_2=[0,2],\;v_3=[3,1]$.`,
      r`Scores $q\cdot k_i/\sqrt2 = [0.707,\,0,\,0.707]$ → softmax → $\alpha=[0.401,\,0.198,\,0.401]$.`,
      r`Output $\sum_i\alpha_i v_i = [1.604,\;0.797]$ — a blend dominated by $v_1$ and $v_3$.`,
    ],
    hero: { t: "diagram", id: "crossattn", caption: "The full computation as a pipeline: scores → scale → softmax → weighted sum of values." },
    body: r`### Step 1 — dot products
$$
q\cdot k_1 = 1\cdot1+0\cdot0 = 1,\qquad q\cdot k_2 = 1\cdot0+0\cdot1 = 0,\qquad q\cdot k_3 = 1\cdot1+0\cdot1 = 1
$$

### Step 2 — scale by $\sqrt{d_k}=\sqrt2\approx1.4142$
$$
s = \Big[\tfrac{1}{\sqrt2},\;0,\;\tfrac{1}{\sqrt2}\Big] \approx [0.7071,\;0,\;0.7071]
$$

### Step 3 — softmax
$$
e^{0.7071}\approx 2.0281,\quad e^{0}=1,\qquad Z = 2.0281+1+2.0281 = 5.0562
$$
$$
\alpha = \Big[\tfrac{2.0281}{5.0562},\;\tfrac{1}{5.0562},\;\tfrac{2.0281}{5.0562}\Big]\approx[0.4011,\;0.1978,\;0.4011]
$$
Check: $0.4011+0.1978+0.4011 = 1.0000$.

### Step 4 — weighted sum of values
$$
o = 0.4011\begin{bmatrix}1\\0\end{bmatrix} + 0.1978\begin{bmatrix}0\\2\end{bmatrix} + 0.4011\begin{bmatrix}3\\1\end{bmatrix}
= \begin{bmatrix}0.4011+1.2033\\ 0.3956+0.4011\end{bmatrix}
\approx \begin{bmatrix}1.604\\0.797\end{bmatrix}
$$

### What to notice
- $k_2$ is **orthogonal** to $q$, so it gets the lowest weight — but not zero. Softmax is soft; even an irrelevant position contributes about 20% here. In real models with $d_k=64$, scores spread much further apart and weights become far more peaked.
- $k_1$ and $k_3$ tie, even though $k_3$ is longer: $q=[1,0]$ only "asks about" the first coordinate.
- The output lives in **value space**, not key space. Keys decide *where* to look; values decide *what* is retrieved. That separation is why Q, K and V are three different projections.

### The same thing in matrix form
For all $m$ decoder positions at once, with encoder output $H\in\mathbb R^{n\times d}$ and decoder states $S\in\mathbb R^{m\times d}$:

$$
Q = S\,W^Q,\quad K = H\,W^K,\quad V = H\,W^V,\qquad \operatorname{CrossAttn}(S,H)=\operatorname{softmax}\!\Big(\frac{QK^{\top}}{\sqrt{d_k}}\Big)V\in\mathbb R^{m\times d_v}
$$`,
    code: {
      title: "cross_attention_by_hand.py",
      code: `import torch
q = torch.tensor([[1., 0.]])                        # (m=1, d_k=2)  from the decoder
K = torch.tensor([[1., 0.], [0., 1.], [1., 1.]])    # (n=3, d_k=2)  from the encoder
V = torch.tensor([[1., 0.], [0., 2.], [3., 1.]])    # (n=3, d_v=2)  from the encoder

scores  = q @ K.T / K.size(-1) ** 0.5   # tensor([[0.7071, 0.0000, 0.7071]])
weights = scores.softmax(dim=-1)        # tensor([[0.4011, 0.1978, 0.4011]])
out     = weights @ V                   # tensor([[1.6044, 0.7967]])`,
    },
    ask: ["Why does the orthogonal key still get 20% weight?", "Why are keys and values different projections?"],
  },

  // ───────────────────────────────────────────── 11
  {
    id: "shapes",
    kicker: "Chapter 9 · Under the hood",
    title: "Tensor shapes and parameter count, layer by layer",
    lead: r`Following shapes is the fastest way to truly understand the architecture. Batch $B$, source length $n$, target length $m$, $d=512$, $h=8$, $d_k=64$, $d_{ff}=2048$.`,
    bullets: [
      r`Encoder output: $(B,\,n,\,d)$ — **one vector per source token**, not one per sentence.`,
      r`Cross-attention weights: $(B,\,h,\,m,\,n)$ — every target position × every source position, per head.`,
      r`Encoder layer ≈ **3.15M** parameters; decoder layer ≈ **4.20M** (one extra attention block).`,
      r`6 + 6 layers ≈ 44.1M, plus a shared 37k × 512 embedding ≈ 18.9M → **≈ 63M**, consistent with the paper's 65M.`,
    ],
    hero: { t: "diagram", id: "shapes", caption: "Shapes flowing through one encoder–decoder pass (per batch). Cross-attention is where the two sequence lengths meet." },
    body: r`### Shape trace
| Stage | Tensor | Shape |
|---|---|---|
| Source token ids | $x$ | $(B, n)$ |
| Source embeddings + PE | $X_0$ | $(B, n, 512)$ |
| Per-head Q, K, V (encoder) | $Q,K,V$ | $(B, 8, n, 64)$ |
| Encoder self-attn weights | $A_{\text{enc}}$ | $(B, 8, n, n)$ |
| Encoder output | $H$ | $(B, n, 512)$ |
| Target input ids (shifted) | $y_{\text{in}}$ | $(B, m)$ |
| Decoder masked self-attn weights | $A_{\text{dec}}$ | $(B, 8, m, m)$ |
| Cross-attn queries | $Q_{\times}$ | $(B, 8, m, 64)$ |
| Cross-attn keys / values (from $H$) | $K_{\times},V_{\times}$ | $(B, 8, n, 64)$ |
| Cross-attn weights | $A_{\times}$ | $(B, 8, m, n)$ |
| Decoder output | $S$ | $(B, m, 512)$ |
| Logits | $z$ | $(B, m, |\mathcal V|)$ |

### Parameter count for one encoder layer
- Multi-head attention: four $d\times d$ matrices ($W^Q,W^K,W^V,W^O$) plus biases: $4d^2+4d = 4\cdot512^2 + 2048 = 1{,}050{,}624$.
- FFN: $d\,d_{ff} + d_{ff} + d_{ff}\,d + d = 2\cdot512\cdot2048 + 2048 + 512 = 2{,}099{,}712$.
- Two LayerNorms: $2\cdot2d = 2{,}048$.

$$
P_{\text{enc layer}} = 1{,}050{,}624 + 2{,}099{,}712 + 2{,}048 = 3{,}152{,}384 \approx 3.15\text{M}
$$

### One decoder layer
Two attention blocks (masked self + cross), one FFN, three LayerNorms:

$$
P_{\text{dec layer}} = 2(4d^2+4d) + (2d\,d_{ff}+d_{ff}+d) + 3\cdot 2d = 2{,}101{,}248+2{,}099{,}712+3{,}072 = 4{,}204{,}032
$$

### Whole model
$$
6\cdot3{,}152{,}384 + 6\cdot4{,}204{,}032 = 44{,}138{,}496,\qquad 37{,}000\times512 = 18{,}944{,}000
$$

Total ≈ 63.1M with a single shared embedding/output matrix (sinusoidal PE has no parameters). The paper reports ≈65M; the difference comes from the exact vocabulary size and small implementation details.

### Compute and memory
Attention cost per layer is $O(n^2 d)$ for encoder self-attention, $O(m^2 d)$ for decoder self-attention and $O(m\,n\,d)$ for cross-attention. The FFN costs $O((n+m)\,d\,d_{ff})$. For short sequences the FFN dominates; once length exceeds a few times $d$, the quadratic attention terms dominate — the motivation for efficient-attention research.`,
    ask: ["Why does the decoder layer have more parameters?", "Where does the quadratic cost come from?"],
  },

  // ───────────────────────────────────────────── 12
  {
    id: "inference",
    kicker: "Chapter 10 · Inference",
    title: "Decoding: greedy, beam search and sampling",
    lead: r`At test time there is no reference output. The decoder must generate token by token, and finding the single most probable sequence exactly is intractable ($|\mathcal V|^m$ candidates).`,
    bullets: [
      r`**Greedy**: take $\arg\max$ at every step — fast, but locally optimal choices can lead to a poor whole sentence.`,
      r`**Beam search** keeps the $k$ best partial hypotheses by total log-probability; standard for translation ($k\approx4$–$5$).`,
      r`**Length penalty** stops beam search from preferring short outputs, since every token multiplies in a probability below 1.`,
      r`**Run the encoder once**; cache its K/V for cross-attention and cache decoder self-attention K/V across steps.`,
    ],
    hero: { t: "diagram", id: "beam", caption: "Beam search with k = 2 on a toy example. Numbers are log-probabilities; greedy would commit to the locally best first token and miss the better full sentence." },
    body: r`### The search problem
We want $\hat y = \arg\max_{y}\;\log p(y\mid x) = \arg\max_y \sum_{t}\log p(y_t\mid y_{<t},x)$. Exhaustive search over $|\mathcal V|^m$ sequences is impossible, so we approximate.

### Greedy decoding
$\hat y_t = \arg\max_{k} p(k\mid \hat y_{<t},x)$. Cost: $m$ decoder steps. Failure mode: a token that looks best now can force a low-probability continuation later ("garden path").

### Beam search
Maintain the $k$ best prefixes. At each step, extend each by every vocabulary token, score the $k\,|\mathcal V|$ candidates by cumulative log-probability, keep the top $k$. Finished hypotheses (that emitted ⟨eos⟩) are set aside. In the diagram, greedy picks "A" ($-0.5$) over "The" ($-0.7$) at step 1 but every continuation of "A" is poor; beam search keeps both and finds "The cat" with total $-0.7 + (-0.3) = -1.0$, better than the best "A …" path, $-0.5 + (-0.9) = -1.4$.

### Length normalisation
Summed log-probabilities always decrease with length, so raw beam search is biased toward short outputs. GNMT (Wu et al., 2016) rescored with

$$
\operatorname{score}(Y) = \frac{\log p(Y\mid X)}{lp(Y)},\qquad lp(Y)=\frac{(5+|Y|)^{\alpha}}{(5+1)^{\alpha}},\quad \alpha\in[0.6,\,1]
$$

The original Transformer used beam size 4 and $\alpha=0.6$.

### Sampling (for open-ended generation)
For creative tasks, mode-seeking search produces bland, repetitive text. Instead sample from a modified distribution:
- **Temperature** $T$: $p_k\propto \exp(z_k/T)$; $T<1$ sharpens, $T>1$ flattens.
- **Top-$k$**: sample only among the $k$ most likely tokens.
- **Nucleus / top-$p$** (Holtzman et al., 2020): sample from the smallest set whose cumulative probability exceeds $p$.

### Making it fast: caching
- The encoder runs **once**; its output $H$ is fixed during decoding, so each layer's cross-attention $K = HW^K$, $V=HW^V$ is computed once and reused for every step.
- In decoder self-attention, keys and values of previous positions never change (causal mask), so they are cached and only the newest position's Q, K, V are computed: the **KV cache**. Per-step cost drops from $O(t^2 d)$ to $O(t\,d)$.`,
    code: {
      title: "greedy_decode.py",
      code: `@torch.no_grad()
def greedy_decode(model, src, bos, eos, max_len=100):
    memory = model.encode(src)                       # run the encoder ONCE: (B, n, d)
    ys = torch.full((src.size(0), 1), bos, dtype=torch.long)
    for _ in range(max_len):
        logits = model.decode(ys, memory)            # (B, t, |V|)
        next_tok = logits[:, -1].argmax(-1, keepdim=True)
        ys = torch.cat([ys, next_tok], dim=1)        # feed the prediction back in
        if (next_tok == eos).all():
            break
    return ys`,
    },
    ask: ["Why does beam search prefer short sentences?", "What is the KV cache?"],
  },

  // ───────────────────────────────────────────── 13
  {
    id: "code",
    kicker: "Chapter 11 · Implementation",
    title: "A complete encoder–decoder Transformer in PyTorch",
    lead: r`About 40 lines using \`nn.Transformer\`. Every piece from the previous chapters appears: embeddings × $\sqrt d$, positional encoding, causal and padding masks, teacher forcing and a tied output layer.`,
    bullets: [
      r`\`src_key_padding_mask\` / \`memory_key_padding_mask\` hide ⟨pad⟩ in self- and cross-attention.`,
      r`\`generate_square_subsequent_mask(m)\` builds the causal $-\infty$ mask from Chapter 7b.`,
      r`Teacher forcing = \`tgt[:, :-1]\` as input, \`tgt[:, 1:]\` as labels.`,
      r`\`label_smoothing=0.1\` reproduces the original training objective.`,
    ],
    body: r`### Notes on the implementation
- **Batch-first tensors.** \`batch_first=True\` means $(B, \text{len}, d)$ everywhere, matching the shape table.
- **Embedding scale.** The embeddings are multiplied by $\sqrt{d_{\text{model}}}$ so their magnitude is comparable to the positional encodings (which lie in $[-1,1]$).
- **Pre-norm.** \`norm_first=True\` gives the more stable pre-LN variant.
- **Weight tying.** \`self.out.weight = self.tgt_emb.weight\` shares the target embedding with the output projection, cutting $|\mathcal V|\cdot d$ parameters.
- **Optimiser.** The original paper used Adam ($\beta_1=0.9,\beta_2=0.98,\epsilon=10^{-9}$) with warm-up: $\text{lr} = d^{-0.5}\cdot\min(\text{step}^{-0.5},\ \text{step}\cdot\text{warmup}^{-1.5})$, warmup = 4000 steps.

$$
\text{lr}(s) = d_{\text{model}}^{-1/2}\cdot\min\!\big(s^{-1/2},\; s\cdot w^{-3/2}\big)
$$

The learning rate rises linearly for $w$ steps, then decays as $1/\sqrt{s}$. Warm-up matters for post-norm Transformers, whose early gradients are large and unstable.`,
    code: {
      title: "seq2seq_transformer.py",
      code: `import math, torch, torch.nn as nn

class PositionalEncoding(nn.Module):
    def __init__(self, d, max_len=5000):
        super().__init__()
        pos = torch.arange(max_len).unsqueeze(1)
        div = torch.exp(torch.arange(0, d, 2) * (-math.log(10000.0) / d))
        pe = torch.zeros(max_len, d)
        pe[:, 0::2], pe[:, 1::2] = torch.sin(pos * div), torch.cos(pos * div)
        self.register_buffer("pe", pe)
    def forward(self, x):                         # x: (B, L, d)
        return x + self.pe[: x.size(1)]

class Seq2SeqTransformer(nn.Module):
    def __init__(self, src_vocab, tgt_vocab, d=512, heads=8, layers=6, d_ff=2048, pad=0):
        super().__init__()
        self.d, self.pad = d, pad
        self.src_emb, self.tgt_emb = nn.Embedding(src_vocab, d), nn.Embedding(tgt_vocab, d)
        self.pos = PositionalEncoding(d)
        self.core = nn.Transformer(d, heads, layers, layers, d_ff, dropout=0.1,
                                   batch_first=True, norm_first=True)
        self.out = nn.Linear(d, tgt_vocab)
        self.out.weight = self.tgt_emb.weight      # weight tying

    def encode(self, src):
        return self.core.encoder(self.pos(self.src_emb(src) * math.sqrt(self.d)),
                                 src_key_padding_mask=(src == self.pad))

    def decode(self, tgt_in, memory, src=None):
        m = tgt_in.size(1)
        causal = self.core.generate_square_subsequent_mask(m, device=tgt_in.device)
        h = self.core.decoder(self.pos(self.tgt_emb(tgt_in) * math.sqrt(self.d)), memory,
                              tgt_mask=causal, tgt_key_padding_mask=(tgt_in == self.pad),
                              memory_key_padding_mask=None if src is None else (src == self.pad))
        return self.out(h)                          # (B, m, |V|)

    def forward(self, src, tgt_in):
        return self.decode(tgt_in, self.encode(src), src)

# ---- one teacher-forced training step ----
model = Seq2SeqTransformer(src_vocab=8000, tgt_vocab=8000)
loss_fn = nn.CrossEntropyLoss(ignore_index=0, label_smoothing=0.1)
opt = torch.optim.Adam(model.parameters(), lr=1e-4, betas=(0.9, 0.98), eps=1e-9)

src = torch.randint(1, 8000, (32, 20))           # (B, n)
tgt = torch.randint(1, 8000, (32, 22))           # (B, m+1), starts with <bos>, ends with <eos>
logits = model(src, tgt[:, :-1])                 # input: shifted right
loss = loss_fn(logits.reshape(-1, logits.size(-1)), tgt[:, 1:].reshape(-1))
loss.backward(); opt.step(); opt.zero_grad()`,
    },
    ask: ["Why multiply embeddings by sqrt(d)?", "What does weight tying save?"],
  },

  // ───────────────────────────────────────────── 14
  {
    id: "family",
    kicker: "Chapter 12 · The family",
    title: "One pattern, many modalities",
    lead: r`Swap the encoder's input modality or the decoder's output modality and the same blueprint covers translation, speech, vision, segmentation and generative models.`,
    bullets: [
      r`**T5, BART** — text→text Transformers; every NLP task cast as "input text → output text".`,
      r`**Whisper** — audio log-Mel spectrogram → encoder → text decoder with task tokens.`,
      r`**Image captioning / OCR** — CNN or ViT encoder → text decoder via cross-attention.`,
      r`**U-Net, autoencoders, VAEs** — encoder–decoder where the output has the *same* modality as the input.`,
    ],
    hero: { t: "diagram", id: "family", caption: "The same encoder → representation → decoder pattern across modalities." },
    body: r`### Encoder-only, decoder-only, encoder–decoder
| Family | Example | Attention | Typical use | Training objective |
|---|---|---|---|---|
| Encoder-only | BERT | bidirectional self-attn | classification, retrieval, tagging | masked-token prediction |
| Decoder-only | GPT | causal self-attn | open-ended generation, chat | next-token prediction |
| Encoder–decoder | T5, BART, Whisper | bidirectional enc + causal dec + cross-attn | translation, summarisation, ASR | conditional NLL (span corruption, denoising) |

A decoder-only model can do translation too, by putting the source in the prompt — the "encoding" is then done by the same causal stack. Encoder–decoders remain attractive when the input is long relative to the output, when input and output are different modalities, or when bidirectional encoding of the input matters.

### T5 and BART
- **T5** (Raffel et al., 2020) pretrains with *span corruption*: random spans of the input are replaced by sentinel tokens, and the decoder must output the missing spans. Every downstream task becomes text-to-text ("translate English to German: …", "summarize: …").
- **BART** (Lewis et al., 2020) is a denoising autoencoder: corrupt the text (masking, deletion, sentence shuffling) and train the decoder to reconstruct the original.

### Speech: Whisper
Whisper (Radford et al., 2022) feeds 30-second log-Mel spectrograms through two convolution layers and a Transformer encoder; the decoder generates text conditioned on special tokens that select language, task (transcribe vs translate) and timestamps.

### Vision → text
"Show, Attend and Tell" (Xu et al., 2015) applied Bahdanau-style attention over a CNN's spatial feature map, so each generated word attends to an image region. Modern captioning and OCR models use a ViT encoder (image patches as tokens) with a text decoder.

### Same-modality encoder–decoders
**U-Net** (Ronneberger et al., 2015) downsamples an image in the encoder, upsamples in the decoder, and adds *skip connections* between matching resolutions so fine spatial detail is not lost in the bottleneck — a convolutional cousin of attention's fix. It is the backbone of segmentation models and of the denoiser in diffusion models.

An **autoencoder** trains $\hat x = g(f(x))$ to reconstruct its input through a narrow code $z$. A **variational autoencoder** (Kingma & Welling, 2014) makes the code probabilistic and maximises the evidence lower bound:

$$
\log p_\theta(x)\;\ge\;\underbrace{\mathbb E_{q_\phi(z\mid x)}\big[\log p_\theta(x\mid z)\big]}_{\text{reconstruction}} \;-\; \underbrace{\mathrm{KL}\big(q_\phi(z\mid x)\,\|\,p(z)\big)}_{\text{regulariser}}
$$

with the reparameterisation $z = \mu_\phi(x) + \sigma_\phi(x)\odot\epsilon$, $\epsilon\sim\mathcal N(0,I)$, so gradients flow through the sampling step.

> **Where the family resemblance stops:** in an autoencoder the bottleneck is the *point* — it forces a compact representation. In a translation model the bottleneck was a *bug*, and attention removed it.`,
    ask: ["When should I use encoder-decoder instead of decoder-only?", "How is a VAE related to seq2seq?"],
  },

  // ───────────────────────────────────────────── 15
  {
    id: "compare",
    kicker: "Chapter 13 · Trade-offs",
    title: "RNN vs attention-RNN vs Transformer",
    lead: r`The move from recurrence to attention traded **sequential computation** for **quadratic memory** — a trade that fits GPUs extremely well.`,
    bullets: [
      r`RNN layer: $O(n d^2)$ compute, but $O(n)$ **sequential** steps and $O(n)$ path length between distant tokens.`,
      r`Self-attention layer: $O(n^2 d)$ compute, $O(1)$ sequential steps, $O(1)$ path length.`,
      r`Self-attention is cheaper than recurrence whenever $n < d$ — true for most sentences with $d = 512$.`,
      r`Long documents ($n \gg d$) motivate sparse, linear and windowed attention variants.`,
    ],
    hero: {
      t: "math",
      latex: [
        r`\underbrace{O(n^2\cdot d)}_{\text{self-attention}}\quad\text{vs}\quad \underbrace{O(n\cdot d^2)}_{\text{recurrent}}\quad\Longrightarrow\quad \text{attention is cheaper iff } n<d`,
      ],
      caption: "Per-layer complexity from Vaswani et al. (2017), Table 1.",
    },
    body: r`### Complexity table
| Layer type | Compute per layer | Sequential ops | Max path length |
|---|---|---|---|
| Recurrent | $O(n\,d^2)$ | $O(n)$ | $O(n)$ |
| Convolutional (kernel $k$) | $O(k\,n\,d^2)$ | $O(1)$ | $O(\log_k n)$ |
| Self-attention | $O(n^2\,d)$ | $O(1)$ | $O(1)$ |
| Self-attention (restricted window $r$) | $O(r\,n\,d)$ | $O(1)$ | $O(n/r)$ |

**Maximum path length** is the number of layers/steps a signal must traverse to connect two positions. Shorter paths make long-range dependencies easier to learn — the same argument we made for attention fixing the bottleneck.

### Practical comparison
| | Seq2seq RNN | RNN + attention | Transformer |
|---|---|---|---|
| Source representation | 1 vector | $n$ vectors | $n$ vectors per layer |
| Training parallelism | none across time | none across time | full (teacher forcing + mask) |
| Long-input quality | degrades | good | good (until memory limit) |
| Memory in length | $O(n)$ | $O(nm)$ | $O(n^2 + m^2 + nm)$ |
| Inference per step | $O(d^2)$ | $O(nd + d^2)$ | $O((t+n)d + d^2)$ with KV cache |

### Training speed in the original paper
The base Transformer trained in about 12 hours on 8 P100 GPUs and the big model in 3.5 days, while matching or beating recurrent and convolutional systems that cost several times more compute — the result that drove the field's switch to attention.`,
    ask: ["When is self-attention cheaper than an RNN?", "What does maximum path length mean?"],
  },

  // ───────────────────────────────────────────── 16
  {
    id: "pitfalls",
    kicker: "Chapter 14 · Misconceptions",
    title: "Common misconceptions, corrected",
    lead: r`Each of these is a frequent wrong answer in our diagnostics. Knowing *why* it is wrong is the fastest route to a solid mental model.`,
    bullets: [
      r`✗ "The encoder outputs one sentence vector." ✓ Modern encoders output **one vector per token**; only 2014 seq2seq used a single vector.`,
      r`✗ "Cross-attention queries come from the encoder." ✓ **Queries from the decoder**, keys and values from the encoder.`,
      r`✗ "The decoder sees the future during training." ✓ The **causal mask** hides it; only the *labels* are known.`,
      r`✗ "Attention weights explain the model." ✓ They are a useful diagnostic, not a faithful explanation.`,
    ],
    body: r`### More traps
- **"The encoder runs again at every decoding step."** No — it runs once per input. Only the decoder is iterated.
- **"Positional encodings are added at every layer."** In the original Transformer they are added once, at the input. (Relative-position schemes like T5's bias and RoPE act inside every attention layer instead.)
- **"Softmax picks the best key."** Softmax gives every key a non-zero weight. Hard selection would be $\arg\max$, which is not differentiable.
- **"Encoder–decoder = autoencoder."** An autoencoder is one special case whose target equals the input.
- **"Bigger beam is always better."** Very wide beams often *lower* translation quality and favour short or generic outputs (the "beam search curse"); $k=4$–$10$ is typical.
- **"Teacher forcing means the model is cheating."** It is a training efficiency trick; the causal mask ensures each prediction only uses the past.

### Self-check
If you can answer these without notes, you understand the architecture:
1. What are the shapes of $Q$, $K$ and $V$ in cross-attention, and which side does each come from?
2. Why does dividing by $\sqrt{d_k}$ keep softmax trainable?
3. What would break if the decoder had no causal mask?
4. Why is the encoder output computed only once during beam search?`,
    quiz: [
      { q: "In encoder–decoder cross-attention, where do the queries come from?", options: ["The decoder's hidden states", "The encoder's output", "The positional encodings"], correct: 0, why: "The decoder asks the questions (queries); the encoder output provides both keys and values." },
      { q: "What is the shape of the cross-attention weight matrix for one head?", options: ["m × n (target × source)", "n × n (source × source)", "m × m (target × target)"], correct: 0, why: "Each of the m target positions holds one distribution over the n source positions." },
      { q: "Why did classic seq2seq struggle with long sentences?", options: ["The whole source had to fit in one fixed-size vector", "LSTMs cannot process more than 20 tokens", "Softmax was too slow for long vocabularies"], correct: 0, why: "The fixed-length context vector is an information bottleneck; attention removes it by giving the decoder access to every encoder state." },
      { q: "What does the √d_k scaling prevent?", options: ["Softmax saturating because dot products grow with dimension", "Embeddings growing too large", "The causal mask leaking future tokens"], correct: 0, why: "Dot products of d_k-dimensional random vectors have variance d_k; scaling restores unit variance so softmax gradients don't vanish." },
      { q: "During teacher forcing, what does the decoder receive as input at step t?", options: ["The ground-truth token y*_{t−1}", "Its own prediction from step t−1", "The encoder state h_t"], correct: 0, why: "Teacher forcing feeds the reference prefix (target shifted right), enabling parallel training — and causing exposure bias at test time." },
    ],
    ask: ["Quiz me on encoder-decoder", "What is exposure bias?"],
  },

  // ───────────────────────────────────────────── 17
  {
    id: "summary",
    kicker: "Chapter 15 · Summary",
    title: "Everything on one slide",
    lead: r`An encoder–decoder models $p(y\mid x)$ by reading the input into vectors, then writing the output one token at a time while **attending back** to those vectors.`,
    bullets: [
      r`2014 seq2seq: RNN encoder → **one** context vector → RNN decoder. Simple, but a bottleneck.`,
      r`2015 attention: a **new context per output step**, $c_t=\sum_i\alpha_{t,i}h_i$ — soft, learned alignment.`,
      r`2017 Transformer: self-attention + cross-attention + FFN, **fully parallel** training via masks.`,
      r`Train with teacher forcing + cross-entropy; decode with beam search or sampling; cache everything.`,
      r`Unlocks next on your map: **cross-attention**, **T5/BART**, **Whisper**, **U-Net**, **diffusion**.`,
    ],
    hero: {
      t: "math",
      latex: [
        r`Z = \operatorname{Enc}(x_{1:n})\in\mathbb R^{n\times d}`,
        r`p(y_t\mid y_{<t},x)=\operatorname{softmax}\!\Big(W_o\,\operatorname{Dec}\big(y_{<t},\;\underbrace{\operatorname{softmax}\big(\tfrac{QK_Z^{\top}}{\sqrt{d_k}}\big)V_Z}_{\text{cross-attention}}\big)\Big)`,
      ],
      caption: "The whole architecture in two lines.",
    },
    body: r`### References
1. Sutskever, Vinyals & Le (2014). *Sequence to Sequence Learning with Neural Networks.* NeurIPS.
2. Cho et al. (2014). *Learning Phrase Representations using RNN Encoder–Decoder for Statistical Machine Translation.* EMNLP. — and *On the Properties of Neural Machine Translation: Encoder–Decoder Approaches.* SSST-8.
3. Bahdanau, Cho & Bengio (2015). *Neural Machine Translation by Jointly Learning to Align and Translate.* ICLR.
4. Luong, Pham & Manning (2015). *Effective Approaches to Attention-based Neural Machine Translation.* EMNLP.
5. Bengio et al. (2015). *Scheduled Sampling for Sequence Prediction with Recurrent Neural Networks.* NeurIPS.
6. Wu et al. (2016). *Google's Neural Machine Translation System.* arXiv:1609.08144.
7. Vaswani et al. (2017). *Attention Is All You Need.* NeurIPS.
8. Raffel et al. (2020). *Exploring the Limits of Transfer Learning with a Unified Text-to-Text Transformer (T5).* JMLR.
9. Lewis et al. (2020). *BART: Denoising Sequence-to-Sequence Pre-training.* ACL.
10. Radford et al. (2022). *Robust Speech Recognition via Large-Scale Weak Supervision (Whisper).* arXiv:2212.04356.
11. Ronneberger, Fischer & Brox (2015). *U-Net.* MICCAI.  — Kingma & Welling (2014). *Auto-Encoding Variational Bayes.* ICLR.
12. Xu et al. (2015). *Show, Attend and Tell.* ICML.  — Holtzman et al. (2020). *The Curious Case of Neural Text Degeneration.* ICLR.

### How this lesson was personalised
The concept graph lists **Embeddings** and **Recurrent Neural Networks** as prerequisites of *Encoder–Decoder Architecture*, and **Attention Mechanism**, **Cross-Attention** and **T5** as concepts it unlocks. Every chapter opens with a connection to one of those known concepts and closes by stating where the connection stops.`,
    ask: ["Summarise the whole topic in 5 sentences", "What should I learn next?"],
  },
];

/** Plain-text serialisation of the whole lesson, used to ground the live tutor. */
export function theoryAsText(): string {
  return SECTIONS.map((s, i) => [
    `## ${i + 1}. ${s.title} (${s.kicker})`,
    s.lead,
    ...s.bullets.map(b => "- " + b),
    s.hero?.t === "math" ? s.hero.latex.map(l => `$$${l}$$`).join("\n") : "",
    s.hero ? `[Figure] ${s.hero.caption}` : "",
    s.body,
    s.code ? `Code (${s.code.title}):\n${s.code.code}` : "",
  ].filter(Boolean).join("\n\n")).join("\n\n---\n\n");
}
