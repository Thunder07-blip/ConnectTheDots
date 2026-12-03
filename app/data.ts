export type State = "demonstrated" | "understood" | "emerging" | "new";
export type Concept = { id: string; name: string; state: State; ask: string; note: string };
export const STATE_LABEL: Record<State, string> = {
  demonstrated: "Demonstrated", understood: "Understood", emerging: "Emerging", new: "Not introduced",
};
export const CONCEPTS: Concept[] = [
  { id: "tokens", name: "Tokens", state: "demonstrated", ask: "", note: "Answered applied questions correctly." },
  { id: "embeddings", name: "Embeddings", state: "understood", ask: "", note: "Explained what a vector encodes; could not yet say how it is learned." },
  { id: "nn", name: "Neural networks", state: "understood", ask: "", note: "Verified with a short diagnostic." },
  { id: "matmul", name: "Matrix multiplication", state: "emerging", ask: "Why is matrix multiplication needed here?", note: "Recognizes it, shaky on dimensions." },
  { id: "softmax", name: "Softmax", state: "emerging", ask: "Why is softmax in my path?", note: "Added to path as reinforcement." },
  { id: "posenc", name: "Positional encoding", state: "new", ask: "Why do Transformers need positional encoding?", note: "New concept." },
  { id: "qkv", name: "Query, Key, Value", state: "new", ask: "Why does attention need Query, Key and Value?", note: "New concept." },
  { id: "attention", name: "Self-attention", state: "new", ask: "Teach me self-attention from what I know", note: "New concept." },
  { id: "mha", name: "Multi-head attention", state: "new", ask: "Why multiple attention heads?", note: "New concept." },
  { id: "block", name: "Transformer block", state: "new", ask: "Put it all together: the Transformer block", note: "Target." },
];
export const PATH = ["matmul", "softmax", "posenc", "qkv", "attention", "mha", "block"];

export type Block =
  | { t: "p"; text: string }
  | { t: "connect"; known: string[]; target: string; limit: string }
  | { t: "math"; title: string; lines: string[]; note?: string }
  | { t: "code"; title: string; code: string }
  | { t: "levels"; active: number }
  | { t: "check"; id: string; concept: string; q: string; options: string[]; correct: number; right: string; wrong: string }
  | { t: "path"; items: string[] }
  | { t: "profile"; rows: [string, string][] };
export type Reply = { blocks: Block[]; chips: string[] };

export const REPLIES: Record<string, Reply> = {
  start: {
    blocks: [
      { t: "p", text: "Good starting point. You told me you know tokens, embeddings, vector spaces and next-token prediction. Before I build your path, I checked those against a few short questions instead of taking them at face value." },
      { t: "profile", rows: [["Tokens", "Demonstrated"], ["Embeddings", "Understood"], ["Neural networks", "Understood"], ["Matrix multiplication", "Emerging"], ["Softmax", "Emerging"]] },
      { t: "p", text: "Two gaps matter for Transformers: matrix multiplication and softmax. I added both to your path as short refreshers, then the five new concepts." },
      { t: "path", items: ["Matrix multiplication (refresher)", "Softmax (refresher)", "Positional encoding", "Query, Key, Value", "Self-attention", "Multi-head attention", "Transformer block"] },
    ],
    chips: ["Teach me self-attention from what I know", "Why is softmax in my path?", "Quiz me"],
  },
  attention: {
    blocks: [
      { t: "p", text: "You already know every token becomes a vector. The catch: that vector is the same no matter what sentence the token sits in. The word “bank” gets one embedding, whether the sentence is about rivers or money." },
      { t: "connect", known: ["Embeddings", "Vector spaces"], target: "Self-attention", limit: "Attention is not cosine similarity between raw embeddings. The model learns separate projections first, which is where Query, Key and Value come in." },
      { t: "p", text: "Self-attention lets each token look at every other token and pull in the information that helps, producing a context-aware vector. Same idea as your embeddings, but now the representation depends on the neighbors." },
      { t: "levels", active: 1 },
      { t: "check", id: "c-attn", concept: "attention", q: "Why can't we just use the raw embeddings to decide which tokens matter to each other?", options: ["Raw embeddings are the same in every sentence, so they carry no context", "Embeddings are too long to compare", "Softmax cannot be applied to embeddings"], correct: 0, right: "Right. Context-free vectors can't express what a token is looking for. Learned projections fix that. Marking self-attention as Understood.", wrong: "Close, but length isn't the issue. The issue is that a raw embedding is identical in every sentence, so it can't express what this token needs from its neighbors." },
    ],
    chips: ["Why does attention need Query, Key and Value?", "Show the math", "Show the PyTorch code"],
  },
  qkv: {
    blocks: [
      { t: "p", text: "Think of how you search a library, and you already understand the three roles." },
      { t: "connect", known: ["Embeddings", "Linear layers"], target: "Query, Key, Value", limit: "The library analogy stops at lookup. In a Transformer nothing is retrieved exactly: you get a weighted blend of every Value, not one book." },
      { t: "p", text: "Each token embedding is multiplied by three learned matrices. Query is what this token is looking for. Key is what it offers for matching. Value is what it contributes if matched. One embedding can't play all three roles well, so we learn three views of it." },
      { t: "check", id: "c-qkv", concept: "qkv", q: "Which statement about Query, Key and Value is correct?", options: ["They are three learned projections of the same token embedding", "Query, Key and Value are three different tokens", "Keys are copied directly from the embedding table"], correct: 0, right: "Exactly. Same input, three learned views. Marking Query, Key, Value as Understood.", wrong: "Not quite. All three come from the same token embedding, each through its own learned weight matrix." },
    ],
    chips: ["Show the math", "Explain with a real-world analogy", "Why multiple attention heads?"],
  },
  math: {
    blocks: [
      { t: "p", text: "Here is the full computation, with matrix shapes so you can see where your matrix multiplication refresher pays off." },
      { t: "math", title: "Scaled dot-product attention", lines: ["Q = X · W_Q      (n × d_k)", "K = X · W_K      (n × d_k)", "V = X · W_V      (n × d_v)", "scores  = Q · Kᵀ / √d_k      (n × n)", "weights = softmax(scores)    (rows sum to 1)", "output  = weights · V        (n × d_v)"], note: "Dividing by √d_k keeps scores in a range where softmax doesn't saturate." },
      { t: "levels", active: 3 },
    ],
    chips: ["Show the PyTorch code", "Explain with a real-world analogy", "Quiz me"],
  },
  code: {
    blocks: [
      { t: "p", text: "Same example, same variable names as the math. Read it next to the equations." },
      { t: "code", title: "self_attention.py", code: "import torch, math\nimport torch.nn as nn\n\nclass SelfAttention(nn.Module):\n    def __init__(self, d_model, d_k):\n        super().__init__()\n        self.q = nn.Linear(d_model, d_k, bias=False)  # W_Q\n        self.k = nn.Linear(d_model, d_k, bias=False)  # W_K\n        self.v = nn.Linear(d_model, d_k, bias=False)  # W_V\n\n    def forward(self, x):                  # x: (batch, n, d_model)\n        Q, K, V = self.q(x), self.k(x), self.v(x)\n        scores = Q @ K.transpose(-2, -1) / math.sqrt(Q.size(-1))\n        weights = scores.softmax(dim=-1)   # each row sums to 1\n        return weights @ V                 # (batch, n, d_k)" },
      { t: "p", text: "The three nn.Linear layers are your learned projections. The softmax line is the one your path flagged as shaky." },
    ],
    chips: ["Why is softmax in my path?", "Why multiple attention heads?", "Quiz me"],
  },
  softmax: {
    blocks: [
      { t: "p", text: "In your diagnostic, you described softmax as “squashing numbers.” That's partly right, and the gap is what matters here." },
      { t: "connect", known: ["Logistic regression", "Probabilities"], target: "Softmax", limit: "Sigmoid handles two outcomes. Softmax is the same idea for many outcomes at once, with all weights competing and summing to 1." },
      { t: "p", text: "In attention, softmax turns raw match scores into weights. A token that matches strongly gets most of the weight, and the rest share what is left. That's why it sits right before the weighted sum of Values." },
      { t: "check", id: "c-soft", concept: "softmax", q: "After softmax, a row of attention scores becomes…", options: ["Weights between 0 and 1 that sum to 1", "Values between -1 and 1", "A one-hot vector of the best match"], correct: 0, right: "Correct. Marking softmax as Understood, and updating your path.", wrong: "Not quite. Softmax is soft: every weight is positive and they sum to 1. A one-hot vector would be argmax." },
    ],
    chips: ["Teach me self-attention from what I know", "Show the math", "Quiz me"],
  },
  analogy: {
    blocks: [
      { t: "p", text: "Picture a team meeting. Each person (token) asks a question (Query) and holds up a name tag describing their expertise (Key). Everyone compares their question with every name tag, decides how much to listen to each person, then blends what those people actually say (Value)." },
      { t: "connect", known: ["Embeddings"], target: "Self-attention", limit: "In a real meeting you listen to a few people. Attention listens to everyone at once, just with different weights, and all tokens run this meeting in parallel." },
      { t: "levels", active: 0 },
    ],
    chips: ["Show the math", "Show the PyTorch code", "Why multiple attention heads?"],
  },
  heads: {
    blocks: [
      { t: "p", text: "One attention pass produces one pattern of who-listens-to-whom. But language has several relationships at once: grammar, coreference, nearby words." },
      { t: "connect", known: ["Convolution filters (from your CNN notes)"], target: "Multi-head attention", limit: "Heads are not hand-designed filters. Nobody assigns each head a job; useful specializations emerge from training and are often messy." },
      { t: "p", text: "Multi-head attention runs several smaller attentions in parallel with their own Q, K, V projections, concatenates the results and mixes them with one more linear layer." },
    ],
    chips: ["Put it all together: the Transformer block", "Show the math", "Quiz me"],
  },
  posenc: {
    blocks: [
      { t: "p", text: "Attention compares every token with every other token, but it has no idea of order. “Dog bites man” and “Man bites dog” would look identical." },
      { t: "connect", known: ["Embeddings", "Vector addition"], target: "Positional encoding", limit: "Sinusoidal encodings are one design. Learned and rotary (RoPE) variants are common in current LLMs, so treat this as evolving, not settled." },
      { t: "p", text: "The fix is to add a position vector to every token embedding before attention. Nearby positions get similar vectors, so the model can reason about order." },
    ],
    chips: ["Why does attention need Query, Key and Value?", "Quiz me"],
  },
  block: {
    blocks: [
      { t: "p", text: "You now have every piece. A Transformer block is just these pieces stacked in a fixed pattern." },
      { t: "math", title: "One Transformer block", lines: ["h = x + MultiHeadAttention(LayerNorm(x))", "y = h + FeedForward(LayerNorm(h))"], note: "The “x +” parts are residual connections. They let gradients flow and keep each layer's edit small." },
      { t: "p", text: "Stack this block dozens of times and add a final output layer that predicts the next token. That is the next-token prediction you started with, so you have come full circle." },
      { t: "profile", rows: [["Self-attention", "Understood"], ["Query, Key, Value", "Understood"], ["Transformer block", "Learning"]] },
    ],
    chips: ["Quiz me", "Show the PyTorch code"],
  },
  quiz: {
    blocks: [
      { t: "p", text: "Teach-back time. Pick the answer you'd defend." },
      { t: "check", id: "c-quiz", concept: "attention", q: "What does the √d_k in the attention formula do?", options: ["It stops scores growing with dimension, keeping softmax from saturating", "It normalizes the embeddings to unit length", "It reduces the number of heads"], correct: 0, right: "Yes. Large dot products push softmax toward one-hot with tiny gradients. Marking self-attention as Demonstrated.", wrong: "Not quite. Dot products grow with dimension, which would saturate softmax. Dividing by √d_k keeps them in a trainable range." },
    ],
    chips: ["Show the math", "Teach me self-attention from what I know"],
  },
  why: {
    blocks: [
      { t: "p", text: "Here is why each prerequisite sits where it does. The path comes from the concept graph, and I only personalize how it's explained." },
      { t: "path", items: ["Matrix multiplication → needed to compute Q, K and V", "Softmax → turns scores into weights", "Positional encoding → restores word order", "Query, Key, Value → what attention is built from", "Self-attention → the core operation"] },
    ],
    chips: ["Why is softmax in my path?", "Teach me self-attention from what I know"],
  },
  fallback: {
    blocks: [
      { t: "p", text: "This is a scripted demo, so I only know a handful of questions. In the full product I'd answer anything and build your path from the knowledge graph. Try one of these:" },
    ],
    chips: ["Teach me self-attention from what I know", "Why does attention need Query, Key and Value?", "Show the math", "Quiz me"],
  },
};

const RULES: [RegExp, string][] = [
  [/^i know|^i understand|already understand|teach me transformers|understand transformers/i, "start"],
  [/softmax/i, "softmax"],
  [/position|order/i, "posenc"],
  [/query|key|value|qkv/i, "qkv"],
  [/head/i, "heads"],
  [/together|block|residual/i, "block"],
  [/math|matrix|equation|formula|derive|shape/i, "math"],
  [/code|pytorch|implement|python/i, "code"],
  [/analogy|real.?world|differently|simple|intuition|eli5/i, "analogy"],
  [/quiz|test|check me|teach.?back/i, "quiz"],
  [/why.*(path|included)|my path/i, "why"],
  [/attention|connect|from what i know/i, "attention"],
];
export function route(text: string): string {
  for (const [re, key] of RULES) if (re.test(text)) return key;
  return "fallback";
}
