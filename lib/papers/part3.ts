import type { Paper } from "./types";

export const PART3: Paper[] = [
  {
    slug: "resnet",
    nickname: "ResNet",
    title: "Deep Residual Learning for Image Recognition",
    authors: "Kaiming He, Xiangyu Zhang, Shaoqing Ren, Jian Sun",
    org: "Microsoft Research",
    year: 2015,
    venue: "CVPR 2016",
    url: "https://arxiv.org/abs/1512.03385",
    category: "Vision",
    tldr: "Add shortcut connections that let each block learn only a small correction on top of its input, and networks can go from about 20 layers to 152 and beyond while getting better, not worse.",
    hook: [
      "ResNet is one of the most cited scientific papers of the 21st century, in any field. Its key idea, the **skip connection**, is so useful that it appears in nearly every deep network built since, including every layer of every Transformer.",
      "It started from a puzzle that should not have existed: making a network deeper was making it worse, even on the data it was trained on.",
    ],
    problem: [
      "Deeper networks can represent more complex functions, so in principle adding layers should never hurt: the extra layers could simply learn to pass their input through unchanged. In practice, the authors found that a 56-layer plain network had **higher training error** than a 20-layer one.",
      "This was not overfitting, since the training error itself got worse. Nor was it simply vanishing gradients, which batch normalisation and careful initialisation had largely addressed. The authors called it the **degradation problem**: deep stacks of layers find it surprisingly hard to learn even the identity mapping, so optimisation gets stuck.",
    ],
    idea: [
      "If learning 'do nothing' is hard for a stack of layers, make 'do nothing' the default. In a **residual block**, the input $x$ skips around a couple of layers and is added back to their output. The layers no longer need to learn the full desired mapping $H(x)$; they learn the **residual** $F(x) = H(x) - x$, the change to make.",
      "If the best thing to do is nothing, the block can simply drive $F$ toward zero, which is easy. And because of the addition, gradients have a direct highway back through the shortcuts to the early layers. Identity shortcuts add no parameters and almost no computation.",
    ],
    steps: [
      { title: "Split the path", text: "The block's input $x$ goes two ways: through a few convolutional layers, and straight across a shortcut." },
      { title: "Learn the residual", text: "The layers (convolution, batch norm, ReLU) compute $F(x)$, the correction to apply." },
      { title: "Add them back", text: "The output is $F(x) + x$, followed by a ReLU." },
      { title: "Use bottlenecks when deep", text: "Deeper ResNets use 1×1 → 3×3 → 1×1 'bottleneck' blocks that shrink and restore the channel count to save computation." },
      { title: "Stack dozens of blocks", text: "Repeat blocks in stages, downsampling between stages (with a projection on the shortcut when shapes change)." },
    ],
    equation: {
      tex: String.raw`y = \mathcal{F}(x, \{W_i\}) + x`,
      caption: "The output of a residual block is the input plus a learned correction. If the correction is zero, the block is a perfect identity.",
    },
    results: [
      "A **152-layer** ResNet, eight times deeper than VGG yet with lower computational complexity, won the ILSVRC 2015 classification task with an ensemble top-5 error of **3.57%**. ResNets also won the ImageNet detection and localisation tasks and the COCO detection and segmentation challenges that year.",
      "On CIFAR-10 the authors trained networks with over **1,000 layers** successfully, showing the optimisation problem was solved.",
    ],
    numbers: [
      { value: "152", label: "layers (8× deeper than VGG)" },
      { value: "3.57%", label: "ImageNet top-5 error" },
      { value: "1,202", label: "layers trained on CIFAR-10" },
    ],
    analogy: {
      text: "Rather than rewriting an essay from scratch at every review, each editor receives the current draft and adds tracked changes. If an editor has nothing useful to add, the draft passes through untouched.",
      breaks: "The 'draft' is a high-dimensional feature map and every edit is a learned continuous transformation, not a discrete change. Analyses later suggested that ResNets behave partly like an ensemble of many shallower paths rather than one strict chain of edits.",
    },
    legacy: [
      "Residual connections are everywhere: Transformers wrap every attention and feed-forward sublayer in one, as do diffusion U-Nets, AlphaFold and modern speech models. ResNet-50 became the standard backbone and benchmark for computer vision for years.",
      "More broadly, the paper changed how researchers think about depth: design the architecture so that optimisation is easy, and depth becomes an asset.",
    ],
    limits: [
      "Gains diminish with extreme depth; making networks wider or using better training recipes often helps as much as adding layers.",
      "ResNets are still convolutional and lack the global, content-dependent mixing of attention, one reason Vision Transformers later caught up at large scale.",
    ],
    related: ["alexnet", "batchnorm", "vit"],
  },
  {
    slug: "alphago",
    nickname: "AlphaGo",
    title: "Mastering the game of Go with deep neural networks and tree search",
    authors: "David Silver, Aja Huang, Chris J. Maddison, Arthur Guez, Laurent Sifre, et al.",
    org: "DeepMind",
    year: 2016,
    venue: "Nature",
    url: "https://www.nature.com/articles/nature16961",
    category: "Reinforcement learning",
    tldr: "Combine a policy network that suggests good moves, a value network that judges positions and Monte Carlo tree search that reads ahead, and you get the first program to beat a professional Go player on a full board.",
    hook: [
      "Go was long considered the grand challenge of game AI. Chess fell to brute-force search in 1997, but Go's board is so large and its positions so subtle that experts predicted a decade more before a computer could beat a top professional.",
      "AlphaGo beat the European champion **5–0** in October 2015. Two months after this paper was published, it beat the legendary Lee Sedol 4–1 in Seoul, in a match watched by over 100 million people.",
    ],
    problem: [
      "Game-playing programs traditionally search a tree of possible future moves and evaluate the resulting positions. Go defeats this in two ways. The **breadth** is enormous, with around 250 legal moves per turn against about 35 in chess, so the tree explodes. And the **evaluation** is hard: unlike chess, there is no simple count of material that tells you who is winning in the middle of a game.",
      "The best programs before AlphaGo used Monte Carlo tree search with hand-crafted rules and random playouts, reaching strong amateur level but nowhere near professionals.",
    ],
    idea: [
      "AlphaGo uses deep convolutional networks to supply the two things search lacked: **intuition** and **judgment**. A **policy network** looks at the board and outputs a probability for every move, narrowing the search to promising candidates. A **value network** looks at a position and predicts who will win, so the search does not have to play every line to the end.",
      "Both networks were trained in stages: first by imitating human experts, then by playing millions of games against itself with reinforcement learning. Monte Carlo tree search then combines them, spending its simulations on moves the policy likes and evaluating positions with a mix of the value network and fast rollouts.",
    ],
    steps: [
      { title: "Learn from experts", text: "A policy network is trained on 30 million positions from expert games on the KGS server, learning to predict the human move 57% of the time." },
      { title: "Improve by self-play", text: "The policy plays against earlier versions of itself and is updated with policy-gradient reinforcement learning toward moves that win. This RL policy won 80% of games against the supervised one." },
      { title: "Learn to judge positions", text: "A value network is trained on 30 million positions, each taken from a separate self-play game to avoid overfitting, to predict the eventual winner." },
      { title: "Search", text: "During a game, Monte Carlo tree search explores moves suggested by the policy network and evaluates leaf positions with the value network plus a fast rollout policy." },
      { title: "Play the most explored move", text: "After thousands of simulations, AlphaGo plays the move the search visited most often." },
    ],
    equation: {
      tex: String.raw`a_t = \arg\max_a \big(Q(s_t, a) + u(s_t, a)\big), \qquad u(s, a) \propto \frac{P(s, a)}{1 + N(s, a)}`,
      caption: "Tree search picks moves that look good so far ($Q$) plus an exploration bonus that favours moves the policy network rates highly ($P$) but that have not been visited much yet ($N$).",
    },
    results: [
      "AlphaGo won **99.8%** of its games against the strongest existing Go programs. The distributed version, running on 1,202 CPUs and 176 GPUs, defeated European champion Fan Hui 5–0, the first time a computer had beaten a professional player on a full 19×19 board without a handicap.",
      "In March 2016 it beat Lee Sedol, one of the greatest players of the era, 4–1. Its 'move 37' in game two, a play no human professional would have considered, became a symbol of machine creativity.",
    ],
    numbers: [
      { value: "5–0", label: "vs European champion Fan Hui" },
      { value: "4–1", label: "vs Lee Sedol, March 2016" },
      { value: "30M", label: "expert positions for the policy net" },
    ],
    analogy: {
      text: "A master player glances at the board and instantly senses a few promising moves (intuition), feels who is ahead (judgment), and then reads out a handful of variations before committing.",
      breaks: "AlphaGo 'reads' thousands of simulated continuations per move, far more than any human. Its intuition comes from statistics over millions of games rather than from strategic concepts it can explain, and it works because Go has perfect information and an exact simulator, which most real-world problems lack.",
    },
    legacy: [
      "AlphaGo Zero (2017) dropped human data entirely, learning from self-play alone and becoming even stronger. AlphaZero generalised the approach to chess and shogi, and MuZero learned without being told the rules.",
      "The same pairing of learned intuition with search has influenced protein structure prediction, chip design, algorithm discovery and the 'search plus learned evaluation' ideas being explored in reasoning-focused language models.",
    ],
    limits: [
      "The system needed enormous compute and, in this version, a large dataset of human games.",
      "It relies on a perfect simulator of the environment and a clear win/loss signal. Real-world problems with uncertainty, hidden information and fuzzy goals are much harder.",
    ],
    related: ["dqn", "instructgpt", "resnet"],
  },
  {
    slug: "transformer",
    nickname: "The Transformer",
    title: "Attention Is All You Need",
    authors: "Ashish Vaswani, Noam Shazeer, Niki Parmar, Jakob Uszkoreit, Llion Jones, Aidan N. Gomez, Łukasz Kaiser, Illia Polosukhin",
    org: "Google Brain · Google Research",
    year: 2017,
    venue: "NeurIPS 2017",
    url: "https://arxiv.org/abs/1706.03762",
    category: "Foundations",
    tldr: "Remove recurrence entirely and let every word attend to every other word in parallel. The resulting architecture trains faster, scales better and now underlies essentially every modern AI model.",
    hook: [
      "The 'T' in ChatGPT stands for Transformer. So does the architecture behind Gemini, Claude, BERT, AlphaFold 2, Whisper, and the Vision Transformer. Almost every headline AI system of the last few years is a variation on the model introduced in this eight-author Google paper.",
      "Its title was a bold claim: the attention mechanism, until then an add-on to recurrent networks, was enough on its own.",
    ],
    problem: [
      "In 2017 the best translation systems were recurrent networks (usually LSTMs) with attention. Recurrence has two costs. It is **sequential**: to process word 50 you must first process words 1 to 49, so you cannot use the full parallel power of GPUs within a sentence. And information between distant words must pass through every step in between, so long-range relationships are hard to learn.",
      "Attention already let a decoder look directly at any source word. The question was whether you still needed the recurrent backbone at all.",
    ],
    idea: [
      "The Transformer uses **self-attention**: every token in a sequence looks at every other token in the same sequence and builds a new representation from the ones it finds relevant. Each token is projected into three vectors: a **query** (what am I looking for?), a **key** (what do I offer?) and a **value** (what information do I pass on?). The match between one token's query and another's key, computed with a dot product and a softmax, decides how much of that token's value flows in.",
      "Instead of one attention pattern, the model runs several in parallel, **multi-head attention** (8 heads in the base model), so different heads can track different relationships such as grammar, reference and position. Because attention ignores order, the model adds **positional encodings** (sinusoidal patterns) to the word embeddings. Every computation in a layer happens for all positions at once, which makes training massively parallel.",
    ],
    steps: [
      { title: "Embed and add position", text: "Each token becomes a vector (512 numbers in the base model), plus a positional encoding so order is not lost." },
      { title: "Multi-head self-attention", text: "Every token gathers information from every other token through 8 parallel attention heads, each with its own learned Q, K and V projections." },
      { title: "Add & normalise", text: "A residual connection adds the input back, followed by layer normalisation, to keep training stable." },
      { title: "Feed-forward network", text: "A small two-layer network processes each position independently, again wrapped in a residual connection and normalisation." },
      { title: "Stack and decode", text: "The encoder stacks 6 such layers. The decoder has 6 layers with masked self-attention (no peeking at future words) plus cross-attention to the encoder's output, and predicts the translation one token at a time." },
    ],
    equation: {
      tex: String.raw`\mathrm{Attention}(Q, K, V) = \mathrm{softmax}\!\left(\frac{QK^{\top}}{\sqrt{d_k}}\right) V`,
      caption: "Scaled dot-product attention. $QK^{\\top}$ scores every query against every key; dividing by $\\sqrt{d_k}$ keeps the scores from growing with dimension and saturating the softmax; the weights then mix the values $V$.",
    },
    results: [
      "On the WMT 2014 English-to-German benchmark the big Transformer scored **28.4 BLEU**, more than 2 points above the best previous results, including ensembles. On English-to-French it reached **41.8 BLEU**, a new single-model state of the art.",
      "It got there at a fraction of the cost: the big model trained in **3.5 days on 8 GPUs**. The authors also showed it generalised beyond translation, performing well on English constituency parsing.",
    ],
    numbers: [
      { value: "28.4", label: "BLEU on English→German" },
      { value: "8", label: "attention heads per layer" },
      { value: "3.5 days", label: "to train the big model on 8 GPUs" },
    ],
    analogy: {
      text: "Picture a room full of people where everyone can hear everyone else at once. Each person decides how much to listen to each speaker based on what they are looking for, then updates their own understanding with what they heard.",
      breaks: "Real people have one set of interests; each Transformer layer has many heads, each with its own learned way of asking and answering, and these 'interests' are learned from data rather than chosen. And everyone listens to everyone, which is why the cost grows with the square of the sequence length.",
    },
    legacy: [
      "Within two years, Transformers became the default for language: **BERT** used the encoder, **GPT** used the decoder. They then spread to vision (ViT), speech (Whisper), proteins (AlphaFold 2), images and video generation, and robotics. Their parallelism made it possible to train on unprecedented amounts of data, which, combined with scaling laws, led directly to today's large language models.",
      "Many of the paper's authors went on to found AI companies, and 'X is all you need' became one of the most imitated paper titles in machine learning.",
    ],
    limits: [
      "Self-attention's memory and compute grow with the **square** of sequence length, which makes very long contexts expensive. A large body of later work (sparse attention, FlashAttention, linear attention, state-space models) tackles this.",
      "Sinusoidal positional encodings were later largely replaced by learned or rotary (RoPE) encodings, and most modern LLMs use only the decoder half of the original design.",
    ],
    related: ["seq2seq-attention", "bert", "gpt3"],
  },
  {
    slug: "bert",
    nickname: "BERT",
    title: "BERT: Pre-training of Deep Bidirectional Transformers for Language Understanding",
    authors: "Jacob Devlin, Ming-Wei Chang, Kenton Lee, Kristina Toutanova",
    org: "Google AI Language",
    year: 2018,
    venue: "NAACL 2019",
    url: "https://arxiv.org/abs/1810.04805",
    category: "Language",
    tldr: "Pre-train a Transformer encoder to fill in masked words using context from both sides, then fine-tune it briefly for any task. It set new records on eleven language benchmarks at once.",
    hook: [
      "In 2019 Google announced that BERT was being used to understand search queries, which it called one of the biggest leaps forward in the history of Search. Overnight, 'pre-train then fine-tune' became the standard way to build language systems.",
      "BERT's insight is that to *understand* a word, you should read what comes after it as well as what comes before.",
    ],
    problem: [
      "Pre-training a language model on lots of unlabelled text and then adapting it to tasks was already showing promise (ELMo, OpenAI's GPT). But those models were **unidirectional**: GPT read left to right, predicting the next word; ELMo stitched together separate left-to-right and right-to-left models.",
      "For understanding tasks, such as answering a question about a passage or deciding whether two sentences contradict each other, you want every word to see its full context on both sides at every layer. The obstacle: in a normal language model, letting a word see the future would let it trivially 'see' the word it is supposed to predict.",
    ],
    idea: [
      "BERT's answer is the **masked language model**. Hide some words in the input and train the model to predict them from everything else. Because the hidden words are gone from the input, the model can safely attend in both directions. BERT chooses 15% of tokens to predict; of those, 80% are replaced with a [MASK] token, 10% with a random word and 10% left unchanged, so the model does not learn to rely on the [MASK] symbol, which never appears in real tasks.",
      "A second objective, **next sentence prediction**, asked whether sentence B actually follows sentence A, to teach relationships between sentences. The architecture is a Transformer encoder only. After pre-training on BooksCorpus (800 million words) and English Wikipedia (2.5 billion words), adapting BERT to a task usually means adding one small output layer and fine-tuning for a few epochs.",
    ],
    steps: [
      { title: "Tokenise", text: "Split text into WordPiece sub-word units (30,000-token vocabulary), adding a [CLS] token at the start and [SEP] between sentences." },
      { title: "Mask", text: "Choose 15% of tokens to predict and corrupt them with the 80/10/10 rule." },
      { title: "Encode bidirectionally", text: "A stack of Transformer encoder layers (12 in BERT-Base, 24 in BERT-Large) lets every token attend to every other token." },
      { title: "Predict", text: "Recover the masked tokens, and use the [CLS] representation to predict whether sentence B follows sentence A." },
      { title: "Fine-tune", text: "For a new task, add a small output layer, for example a classifier on [CLS] or start/end pointers for question answering, and train briefly on labelled data." },
    ],
    equation: {
      tex: String.raw`\mathcal{L}_{\text{MLM}} = -\sum_{i \in \mathcal{M}} \log P\big(x_i \mid \mathbf{x}_{\setminus \mathcal{M}}\big)`,
      caption: "Predict each masked token $x_i$ from the unmasked context $\\mathbf{x}_{\\setminus \\mathcal{M}}$, which includes words on both sides.",
    },
    results: [
      "BERT set new state-of-the-art results on **eleven** NLP tasks. It pushed the GLUE benchmark score to 80.5 (a 7.7-point absolute improvement) and reached an F1 of 93.2 on SQuAD v1.1 question answering, surpassing the reported human performance on that test.",
      "The paper also showed that bigger was consistently better: BERT-Large, with **340 million parameters**, beat BERT-Base (110 million) on every task, even small ones.",
    ],
    numbers: [
      { value: "11", label: "tasks with new records" },
      { value: "340M", label: "parameters in BERT-Large" },
      { value: "15%", label: "of tokens masked" },
    ],
    analogy: {
      text: "Fill-in-the-blank exercises. To guess the missing word in 'The ___ barked at the postman', you use the words on both sides, and practising millions of these teaches you a lot about language.",
      breaks: "A student knows why a word was blanked and can reason about it. BERT's blanks are random, and it guesses from statistical patterns over billions of words, so it learns a little about everything rather than reasoning carefully about anything.",
    },
    legacy: [
      "BERT kicked off a wave of encoder models: RoBERTa (which trained longer and dropped next sentence prediction), ALBERT, DistilBERT, ELECTRA, and domain versions for biomedicine, law and code. It powered search ranking, classification and question answering across industry.",
      "Encoder models in the BERT family still underpin many **embedding** and retrieval systems today, including the vector search behind retrieval-augmented generation.",
    ],
    limits: [
      "BERT is not a generative model; it cannot naturally write long text. Generation moved to decoder-only GPT-style models.",
      "Later work found next sentence prediction contributed little. The [MASK] token creates a mismatch between pre-training and fine-tuning, and the input is limited to 512 tokens.",
    ],
    related: ["transformer", "gpt3", "word2vec"],
  },
  {
    slug: "scaling-laws",
    nickname: "Scaling Laws",
    title: "Scaling Laws for Neural Language Models",
    authors: "Jared Kaplan, Sam McCandlish, Tom Henighan, Tom B. Brown, Benjamin Chess, Rewon Child, et al.",
    org: "OpenAI · Johns Hopkins University",
    year: 2020,
    venue: "arXiv",
    url: "https://arxiv.org/abs/2001.08361",
    category: "Training",
    tldr: "A language model's loss falls as a smooth, predictable power law as you scale up parameters, data and compute, so you can forecast how good a model will be before you train it.",
    hook: [
      "Training a frontier model costs a fortune, so you would like to know in advance whether it will be worth it. This paper showed that for language models, you largely can.",
      "Its graphs, straight lines on log-log axes stretching across seven orders of magnitude, became the strategic justification for the race to build ever-larger models.",
    ],
    problem: [
      "Researchers had many knobs: model size, depth versus width, dataset size, batch size, training time. Improving models was largely trial and error, and it was not clear whether performance would keep improving with scale or hit a wall.",
      "With a fixed compute budget, should you train a small model for a long time or a big model briefly? Should the next dollar go to more data or more parameters? There was no principled answer.",
    ],
    idea: [
      "The authors trained hundreds of Transformer language models, from tiny to over a billion parameters, and measured their test loss (how well they predict the next token). They found that loss follows a **power law** in each of three quantities: the number of non-embedding parameters $N$, the dataset size $D$, and the training compute $C$, as long as the other two are not the bottleneck.",
      "Remarkably, the details of the architecture, such as depth versus width or the number of attention heads, mattered very little within a wide range. Size dominated. They also derived recommendations: larger models are more sample-efficient, so given a compute budget you should train a **very large model** and stop well before it converges, putting most of the extra compute into model size rather than data.",
    ],
    steps: [
      { title: "Train a family of models", text: "Vary parameter count, dataset size and training length across many orders of magnitude." },
      { title: "Measure test loss", text: "Record cross-entropy loss on held-out text for every run." },
      { title: "Plot on log-log axes", text: "Loss against $N$, $D$ or $C$ falls on a straight line, the signature of a power law." },
      { title: "Fit the exponents", text: "Estimate how fast loss falls with each resource (for parameters, $\\alpha_N \\approx 0.076$)." },
      { title: "Extrapolate", text: "Use the fitted curves to predict the loss of much larger models and to choose how to split a compute budget." },
    ],
    equation: {
      tex: String.raw`L(N) = \left(\frac{N_c}{N}\right)^{\alpha_N}, \qquad \alpha_N \approx 0.076`,
      caption: "Loss falls as a power of model size $N$ (when data and compute are plentiful). Similar laws hold for dataset size $D$ and compute $C$.",
    },
    results: [
      "The power laws held across more than **seven orders of magnitude** of compute with no sign of levelling off. Bigger models reached the same loss with fewer training tokens, and overfitting followed a predictable formula depending on the ratio of $N$ to $D$.",
      "The compute-optimal recipe suggested that as budgets grow, model size should grow much faster than dataset size, roughly $N \\propto C^{0.73}$, an insight that shaped GPT-3, published four months later.",
    ],
    numbers: [
      { value: "7+", label: "orders of magnitude of compute" },
      { value: "0.076", label: "fitted exponent for model size" },
      { value: "~20", label: "tokens per parameter (Chinchilla's later fix)" },
    ],
    analogy: {
      text: "A recipe chart that tells you how much better a cake gets as you scale up flour, eggs and oven time, accurately enough to plan a wedding cake from cupcake experiments.",
      breaks: "The chart predicts the average loss, not specific skills; some abilities appear abruptly even while loss improves smoothly. And the original chart's ingredient mix was off: DeepMind's Chinchilla paper (2022) found models should be trained on far more data, about 20 tokens per parameter.",
    },
    legacy: [
      "Scaling laws turned building AI into something closer to engineering: labs now fit small-scale curves before committing to giant training runs. The paper was a key intellectual basis for GPT-3 and the wave of large models that followed.",
      "The **Chinchilla** paper (Hoffmann et al., 2022) revised the optimal balance, showing that model size and data should grow roughly equally. Its 70-billion-parameter model outperformed the 280-billion-parameter Gopher trained with the same compute, which changed how the whole industry trains models.",
    ],
    limits: [
      "Lower loss does not map neatly to specific capabilities, and the laws say nothing about the cost of running a model after training, which favours smaller models trained on more data.",
      "The laws assume an endless supply of high-quality data, which is becoming a real constraint, and they were measured on one model family and one kind of data.",
    ],
    related: ["gpt3", "transformer", "adam"],
  },
];
