/**
 * A complete example of what the orchestrator hands the renderer for one concept (self-attention, persona Rahul).
 * This is the shape Gemini job J4 must return. Note what is absent: no coordinates, no matrices, no colours,
 * no code. Numbers are `*_ref` ids resolved from tool results (below).
 */
import type { Lesson, ToolResults } from "./schema";
import { attentionTool, embeddingTool, scalingTool } from "./tools";

const TOKENS = ["The", "animal", "didn't", "cross", "the", "road", "because", "it", "was", "tired"];

export const TOOL_RESULTS: ToolResults = {
  "tool:attn_001": attentionTool(TOKENS),
  "tool:scale_003": scalingTool(),
  "tool:emb_002": embeddingTool({
    Animals: ["cat", "dog", "horse", "tiger"], Vehicles: ["car", "bus", "train", "truck"], Royalty: ["king", "queen", "prince"],
  }),
};

export const SELF_ATTENTION: Lesson = {
  concept_id: "self_attention",
  title: "Understanding self-attention",
  persona: "rahul_verma",
  blocks: [
    { t: "p", text: "Step 1 of 6: Connect to what you know. You have verified that every token becomes a vector. Today we let those vectors look at each other." },
    { t: "p", text: "Each match score is a scaled dot product, $s_{ij} = \\frac{q_i \\cdot k_j}{\\sqrt{d_k}}$, so a Query and a Key pointing the same way score high." },
    { t: "connect", known: ["Embeddings", "Vector spaces"], target: "Self-attention", limit: "Attention is not cosine similarity between raw embeddings. The model first learns separate projections (Query, Key, Value)." },
    { t: "illustration", id: "ill-1", title: "The picture", template: "attention_spotlight", alt: "In 'The animal didn't cross the road because it was tired', the word 'it' attends mostly to 'animal'.", caption: "Which earlier word does “it” point to? Attention computes that for every token at once." },
    { t: "levels", active: 1 },
    { t: "pipeline", id: "pl-1", title: "From text to vectors (what you already know)", alt: "Text is split into tokens, mapped to ids, then to embedding vectors.",
      steps: [
        { title: "Text", text: "The model receives raw text.", items: ["The animal didn't cross the road"] },
        { title: "Tokens", text: "The text is split into tokens.", items: ["The", "animal", "didn't", "cross", "the", "road"] },
        { title: "Vectors", text: "Each token id looks up a vector. This is the matrix X, shape n × d_model.", items: ["x₁", "x₂", "x₃", "x₄", "x₅", "x₆"] },
      ] },
    { t: "illustration", id: "ill-2", title: "Three roles per token", template: "qkv_library", alt: "Query asks what a token is looking for, Key says what it offers, Value is what it contributes." },
    { t: "flow", id: "fl-1", title: "Inside one attention head",
      alt: "Embeddings X are projected to Q, K and V. Q and K give scores, softmax turns scores into weights, weights combine V into the output.",
      depths: ["intuition", "architecture", "math"],
      nodes: [
        { id: "x", label: "Token vectors X", kind: "vector", hint: "One vector per token", shape: "n × d_model", math: "X" },
        { id: "q", label: "Query", kind: "token", hint: "What am I looking for?", shape: "n × d_k", math: "Q = X·W_Q" },
        { id: "k", label: "Key", kind: "weight", hint: "What do I offer?", shape: "n × d_k", math: "K = X·W_K" },
        { id: "v", label: "Value", kind: "op", hint: "What do I contribute?", shape: "n × d_v", math: "V = X·W_V" },
        { id: "s", label: "Scores", kind: "weight", hint: "How well does each pair match?", shape: "n × n", math: "Q·Kᵀ / √d_k" },
        { id: "w", label: "Softmax weights", kind: "weight", hint: "Turn scores into shares of attention", shape: "n × n, rows sum to 1", math: "softmax(scores)" },
        { id: "o", label: "Output", kind: "loss", hint: "A context-aware vector per token", shape: "n × d_v", math: "weights · V" },
      ],
      edges: [
        { from: "x", to: "q" }, { from: "x", to: "k" }, { from: "x", to: "v" },
        { from: "q", to: "s" }, { from: "k", to: "s" }, { from: "s", to: "w" },
        { from: "w", to: "o" }, { from: "v", to: "o", style: "dashed" },
      ] },
    { t: "equation", id: "eq-1", title: "The attention equation",
      alt: "Attention(Q, K, V) = softmax(Q Kᵀ / √d_k) V",
      latex: "\\mathrm{Attention}(\\htmlClass{t-q}{Q},\\htmlClass{t-k}{K},\\htmlClass{t-v}{V})=\\htmlClass{t-sm}{\\mathrm{softmax}}\\left(\\frac{\\htmlClass{t-q}{Q}\\htmlClass{t-k}{K}^{T}}{\\htmlClass{t-sc}{\\sqrt{d_k}}}\\right)\\htmlClass{t-v}{V}",
      steps: [
        { caption: "Compare every Query with every Key to get match scores.", highlight: ["t-q", "t-k"] },
        { caption: "Divide by √d_k so scores don't grow with dimension and saturate the softmax.", highlight: ["t-sc"] },
        { caption: "Softmax turns each row of scores into weights that sum to 1.", highlight: ["t-sm"] },
        { caption: "Use the weights to blend the Value vectors.", highlight: ["t-v"] },
      ] },
    { t: "heatmap", id: "hm-1", title: "Attention weights for one sentence", alt: "A 10 by 10 matrix of attention weights; the row for 'it' has its largest weight on 'animal'.", matrix_ref: "tool:attn_001", focus: "it" },
    { t: "vector_demo", id: "vd-1", title: "Why a dot product measures match", template: "vector_similarity", props: { a: [2, 1], b: [1.5, 2] }, alt: "Two draggable vectors showing dot product and cosine similarity." },
    { t: "embedding_scatter", id: "es-1", title: "Embeddings: similar things sit close together", alt: "Words cluster by meaning in a 2-D map: animals, vehicles and royalty.", points_ref: "tool:emb_002", groups: ["Animals", "Vehicles", "Royalty"] },
    { t: "chart", id: "ch-1", title: "Why scale by √d_k", alt: "Without scaling, the largest softmax weight approaches 1 as dimension grows; with scaling it stays moderate.",
      series_ref: "tool:scale_003", chart: { kind: "line", xLabel: "key dimension d_k", yLabel: "largest softmax weight" } },
    { t: "code", title: "self_attention.py", code: "scores = Q @ K.transpose(-2, -1) / math.sqrt(d_k)\nweights = scores.softmax(dim=-1)   # each row sums to 1\noutput = weights @ V               # (batch, n, d_v)" },
    { t: "check", id: "c-attn", concept: "attention", q: "Why can't we just use the raw embeddings to decide which tokens matter to each other?", options: ["Raw embeddings are identical in every sentence, so they carry no context", "Embeddings are too long to compare", "Softmax cannot be applied to embeddings"], correct: 0, right: "Right. Learned projections give each token a context-aware way to ask and offer.", wrong: "Not quite. A raw embedding is the same in every sentence, so it can't express what this token needs from its neighbours." },
  ],
};
