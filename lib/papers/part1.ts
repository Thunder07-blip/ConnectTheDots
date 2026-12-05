import type { Paper } from "./types";

export const PART1: Paper[] = [
  {
    slug: "lstm",
    nickname: "LSTM",
    title: "Long Short-Term Memory",
    authors: "Sepp Hochreiter, Jürgen Schmidhuber",
    org: "TU Munich · IDSIA",
    year: 1997,
    venue: "Neural Computation",
    url: "https://www.bioinf.jku.at/publications/older/2604.pdf",
    category: "Foundations",
    tldr: "Give a recurrent network a protected memory cell with gates that decide what to write, keep and read, and it can finally remember information across hundreds or thousands of steps.",
    hook: [
      "Before Transformers, if a computer understood your voice, translated a sentence or recognised handwriting, there was a good chance an LSTM was doing the work. For roughly two decades this one idea was *the* way neural networks handled sequences.",
      "The paper is short on hype and long on a precise diagnosis: it explains **why** ordinary recurrent networks forget, and then designs a cell whose very structure prevents that forgetting.",
    ],
    problem: [
      "A recurrent neural network (RNN) reads a sequence one step at a time and carries a hidden state forward, like a running summary. To train it, we use backpropagation through time: the error signal at the end is sent backwards through every step.",
      "Here is the catch. At each step backwards, the error is multiplied by the network's weights and by the slope of its activation function. Multiply a number smaller than one by itself fifty times and it shrinks to almost nothing; multiply a number larger than one and it explodes. Hochreiter had analysed this in his 1991 thesis: in practice, plain RNNs could not learn dependencies more than about ten steps apart. A network reading a paragraph would have forgotten the subject by the time it reached the verb.",
    ],
    idea: [
      "The LSTM's core trick is the **constant error carousel**: a memory cell whose value is carried to the next step with a self-connection of weight exactly one. Because nothing shrinks or amplifies it on the way, error can flow backwards through that path for a very long time without vanishing.",
      "A memory that never changes would be useless, so the cell is wrapped in **gates**: small neural layers that output numbers between 0 and 1 and multiply the signals passing through them. The input gate decides how much new information to write. The output gate decides how much of the memory to reveal to the rest of the network. A third gate, the **forget gate**, was added in 2000 by Gers, Schmidhuber and Cummins and lets the cell clear itself when old information stops being useful. The modern LSTM everyone uses has all three.",
    ],
    steps: [
      { title: "Look at the input and the last output", text: "At each step the cell sees the current input $x_t$ and its previous output $h_{t-1}$." },
      { title: "Decide what to forget", text: "The forget gate $f_t$ outputs a value between 0 and 1 for every memory slot: 1 means keep it, 0 means erase it." },
      { title: "Propose and write new memory", text: "A candidate update $\\tilde{c}_t$ is computed, and the input gate $i_t$ decides how much of it is written into the cell." },
      { title: "Update the cell", text: "The new memory is the kept part of the old memory plus the gated new content. This addition, not multiplication, is what keeps gradients alive." },
      { title: "Reveal what is needed", text: "The output gate $o_t$ chooses which parts of the (squashed) memory become the output $h_t$ passed to the next layer and the next step." },
    ],
    equation: {
      tex: String.raw`c_t = f_t \odot c_{t-1} + i_t \odot \tilde{c}_t, \qquad h_t = o_t \odot \tanh(c_t)`,
      caption: "The memory $c_t$ is updated by addition: keep some of the old, add some of the new. The gates $f_t$, $i_t$, $o_t$ are each a sigmoid layer, so they act like soft dimmer switches.",
    },
    results: [
      "The paper tested LSTMs on carefully designed synthetic tasks that are impossible without long memory, such as remembering a symbol shown at the start of a long noisy sequence. LSTMs solved problems with time lags of more than **1,000 steps**, where earlier recurrent methods failed completely, and they learned faster too.",
      "The real results came later, once data and compute caught up: state-of-the-art handwriting recognition around 2009, a big leap in speech recognition at Google in 2015, and Google's neural machine translation system in 2016, which was built from stacked LSTMs.",
    ],
    numbers: [
      { value: "1,000+", label: "step time lags learned" },
      { value: "3", label: "gates in the modern cell" },
      { value: "~20 yrs", label: "as the default sequence model" },
    ],
    analogy: {
      text: "Think of a conveyor belt running through a factory. Items (information) ride along the belt untouched unless a worker at a gate decides to remove something, add something, or take a copy to show the manager.",
      breaks: "On the belt, items are either there or not. In an LSTM, the gates are soft: every value is partly kept and partly erased by numbers between 0 and 1, and the 'items' are just continuous numbers, not discrete facts. The 1997 belt also had no 'remove' worker; the forget gate came three years later.",
    },
    legacy: [
      "LSTMs powered the first wave of practical deep learning for sequences: speech assistants, translation, text prediction and music generation. The 2014 sequence-to-sequence papers used them, and so did the attention mechanism that eventually led to the Transformer.",
      "The ideas live on. The **gating** idea reappears in the GRU, in highway networks and in modern recurrent and state-space models such as xLSTM and Mamba, which revisit recurrence to get cheaper long-context models.",
    ],
    limits: [
      "LSTMs process tokens one after another, so they cannot be parallelised across a sequence. On GPUs this makes them much slower to train than Transformers.",
      "Even with gates, very long-range memory is still hard in practice; information must survive every step in between, while attention can jump straight to any earlier token.",
    ],
    related: ["seq2seq-attention", "transformer", "word2vec"],
  },
  {
    slug: "alexnet",
    nickname: "AlexNet",
    title: "ImageNet Classification with Deep Convolutional Neural Networks",
    authors: "Alex Krizhevsky, Ilya Sutskever, Geoffrey E. Hinton",
    org: "University of Toronto",
    year: 2012,
    venue: "NeurIPS 2012",
    url: "https://proceedings.neurips.cc/paper_files/paper/2012/hash/c399862d3b9d6b76c8436e924a68c45b-Abstract.html",
    category: "Vision",
    tldr: "A large convolutional network trained on GPUs crushed the ImageNet competition by more than ten points and started the deep learning revolution.",
    hook: [
      "Many people date the modern AI era to a single result in the autumn of 2012. In the ImageNet Large Scale Visual Recognition Challenge, the best traditional systems made a top-5 error of about 26%. A neural network from Toronto made **15.3%**.",
      "That gap was so large that the computer vision community changed direction almost overnight. Within two years nearly every competitive entry was a deep neural network.",
    ],
    problem: [
      "Recognising objects in photos is hard because the same object looks different under every lighting, angle, background and size. Before 2012, the standard pipeline was to hand-engineer features, using algorithms such as SIFT or HOG that describe edges and gradients, and then feed them into a classifier such as a support vector machine.",
      "Neural networks that learn features directly from pixels existed (LeCun's convolutional networks read cheques in the 1990s), but most researchers believed they were impractical for large, realistic images: too slow to train and too prone to overfitting. What was missing was enough labelled data and enough compute. ImageNet, with 1.2 million labelled training images across 1,000 categories, supplied the data. Gaming GPUs supplied the compute.",
    ],
    idea: [
      "AlexNet is a deep **convolutional neural network**: layers of small learned filters slide over the image, each producing a map of where a pattern appears. Early layers learn edges and colour blobs; deeper layers combine them into textures, parts and whole objects. Nobody programs those filters; they emerge from training.",
      "The paper's real contribution was making this work at scale with a set of practical choices: the **ReLU** activation instead of tanh, which trained several times faster; **dropout** to fight overfitting in the huge fully connected layers; aggressive **data augmentation** with random crops, flips and colour shifts; and a hand-written GPU implementation split across two NVIDIA GTX 580 cards with 3 GB of memory each.",
    ],
    steps: [
      { title: "Input", text: "A 224×224 colour image (a random crop of a larger resized image) enters the network." },
      { title: "Five convolutional layers", text: "Stacks of learned filters detect increasingly complex patterns. Max-pooling layers shrink the maps so later layers see larger regions." },
      { title: "Three fully connected layers", text: "The final feature maps are flattened and passed through two large dense layers of 4,096 units each, regularised with dropout." },
      { title: "Softmax over 1,000 classes", text: "The last layer outputs a probability for every ImageNet category; training minimises cross-entropy against the true label." },
      { title: "Train on two GPUs", text: "The model is split across two GPUs that only communicate at certain layers, and trained with stochastic gradient descent with momentum for about a week." },
    ],
    equation: {
      tex: String.raw`\mathrm{ReLU}(x) = \max(0,\, x)`,
      caption: "One of the simplest equations in deep learning. Unlike tanh, ReLU does not flatten out for large inputs, so gradients stay strong and training is much faster.",
    },
    results: [
      "On ILSVRC-2012 the winning AlexNet entry achieved a top-5 test error of **15.3%**, against **26.2%** for the second-best entry. The network had about **60 million parameters** and **650,000 neurons**.",
      "The paper also showed that depth mattered: removing any single convolutional layer hurt performance by about 2%. And it visualised the learned first-layer filters, which looked like the edge and colour detectors neuroscientists had found in the visual cortex.",
    ],
    numbers: [
      { value: "15.3%", label: "top-5 error (next best: 26.2%)" },
      { value: "60M", label: "parameters" },
      { value: "2", label: "GTX 580 GPUs" },
    ],
    analogy: {
      text: "Picture a stack of stencils. The first stencils pick out simple strokes, the next ones combine strokes into shapes, and the last ones recognise whole objects from the shapes.",
      breaks: "A person designs stencils on purpose. AlexNet's filters are discovered by gradient descent, and they do not always mean what we expect: networks can rely on texture rather than shape, and tiny pixel changes invisible to humans can flip their answer.",
    },
    legacy: [
      "AlexNet proved that **data + GPUs + deep networks** beat hand-engineering, a lesson that has since repeated in speech, translation, games and language. Hinton, Krizhevsky and Sutskever's company was acquired by Google in 2013, and Sutskever went on to co-found OpenAI.",
      "Architecturally it was soon surpassed by VGG, GoogLeNet and ResNet, but the recipe of ReLU, dropout, augmentation and GPU training became standard practice.",
    ],
    limits: [
      "Some design choices, such as local response normalisation and the two-GPU split, were later dropped as unnecessary or replaced by better techniques like batch normalisation.",
      "Most of the parameters sat in the fully connected layers, which made the model large and memory-hungry for its accuracy; later architectures were far more efficient.",
    ],
    related: ["resnet", "dropout", "batchnorm"],
  },
  {
    slug: "word2vec",
    nickname: "Word2Vec",
    title: "Efficient Estimation of Word Representations in Vector Space",
    authors: "Tomas Mikolov, Kai Chen, Greg Corrado, Jeffrey Dean",
    org: "Google",
    year: 2013,
    venue: "ICLR 2013 Workshop",
    url: "https://arxiv.org/abs/1301.3781",
    category: "Language",
    tldr: "Train a tiny model to predict a word's neighbours, and its internal word vectors end up encoding meaning so well that king − man + woman lands near queen.",
    hook: [
      "How do you put the meaning of a word into a computer? Word2Vec's answer is: turn every word into a list of a few hundred numbers, and choose those numbers so that words used in similar contexts get similar lists.",
      "The result was so simple, fast and surprisingly powerful that **word embeddings** became the first layer of almost every language model that followed, including today's LLMs.",
    ],
    problem: [
      "Computers traditionally treated words as arbitrary IDs, or as one-hot vectors: a list as long as the vocabulary with a single 1. In that representation, 'cat' is exactly as different from 'kitten' as it is from 'carburettor'. No notion of similarity exists.",
      "Neural language models from the early 2000s (notably Bengio et al., 2003) already learned dense word vectors, but they were slow to train because of their large hidden layers and full softmax over the vocabulary. Training on billions of words was out of reach.",
    ],
    idea: [
      "The paper builds on the **distributional hypothesis**, captured by the linguist J. R. Firth in 1957: 'You shall know a word by the company it keeps.' If two words appear in similar contexts, they probably mean similar things.",
      "Mikolov and colleagues stripped the neural language model down to almost nothing: no hidden non-linear layer, just an embedding lookup and a prediction. They proposed two architectures. **CBOW** (continuous bag of words) predicts a word from the average of its surrounding words. **Skip-gram** does the reverse: given a word, predict each word around it. Because the model is so small, it can be trained on enormous corpora, and the word vectors it learns along the way turn out to be the valuable product.",
    ],
    steps: [
      { title: "Slide a window over text", text: "For every position in a huge corpus, take the centre word and the words within a few positions of it." },
      { title: "Look up vectors", text: "Each word has a learnable vector, typically 100–300 numbers. Initially they are random." },
      { title: "Predict the context", text: "Skip-gram uses the centre word's vector to score every possible neighbour; the true neighbours should score highest." },
      { title: "Nudge the vectors", text: "Gradient descent adjusts the vectors so true neighbours become more likely. Words that share neighbours get pulled toward the same region of space." },
      { title: "Keep the embeddings", text: "After training, the prediction task is thrown away. The learned vectors are the output." },
    ],
    equation: {
      tex: String.raw`\frac{1}{T}\sum_{t=1}^{T}\ \sum_{-c \le j \le c,\ j \ne 0} \log p(w_{t+j} \mid w_t)`,
      caption: "The skip-gram objective: for every word $w_t$ in the corpus, maximise the probability of the words within $c$ positions of it.",
    },
    results: [
      "The authors trained high-quality vectors on **1.6 billion words** in less than a day, far faster than previous neural approaches, and introduced an analogy test set to measure them.",
      "The famous finding: relationships become **directions** in the vector space. The vector for 'king' minus 'man' plus 'woman' is closest to 'queen'; 'Paris' − 'France' + 'Italy' lands near 'Rome'. Grammar shows up too: 'walking' − 'walk' + 'swim' ≈ 'swimming'. A follow-up paper the same year added negative sampling and phrase vectors, making training faster still.",
    ],
    numbers: [
      { value: "1.6B", label: "words trained in under a day" },
      { value: "300", label: "typical vector dimensions" },
      { value: "2", label: "architectures: CBOW & skip-gram" },
    ],
    analogy: {
      text: "Imagine a map where cities are placed so that cities with the same neighbours end up close together. Without ever being told what a city is, the map reveals regions, countries and coastlines.",
      breaks: "The map has hundreds of dimensions, not two, and 'close' only means 'used in similar contexts'. That is why opposites like 'hot' and 'cold' often sit close together: they appear in the same kinds of sentences.",
    },
    legacy: [
      "Word2Vec made embeddings mainstream. The same idea powers the embedding layer at the bottom of every Transformer, product recommendations ('item2vec'), and the vector search used in retrieval-augmented generation.",
      "It also opened the study of what embeddings learn, including uncomfortable discoveries: a 2016 paper showed the vectors encoded stereotypes such as 'man is to programmer as woman is to homemaker', starting the field of debiasing representations.",
    ],
    limits: [
      "Each word gets exactly **one** vector, so 'bank' (river) and 'bank' (money) are blended together. Contextual models such as ELMo and BERT later gave each occurrence its own vector.",
      "Vectors reflect whatever biases exist in the training text, and the analogy results, while striking, are less reliable than early demonstrations suggested.",
    ],
    related: ["bert", "transformer", "clip"],
  },
  {
    slug: "vae",
    nickname: "Variational Autoencoder",
    title: "Auto-Encoding Variational Bayes",
    authors: "Diederik P. Kingma, Max Welling",
    org: "University of Amsterdam",
    year: 2013,
    venue: "ICLR 2014",
    url: "https://arxiv.org/abs/1312.6114",
    category: "Generative",
    tldr: "Learn to compress data into a smooth, organised space of fuzzy codes, then generate new data by sampling from that space, all trainable with ordinary backpropagation thanks to the reparameterisation trick.",
    hook: [
      "How do you build a model that can *imagine* new faces, new handwriting or new molecules? One answer is to learn a hidden 'space of possibilities' and a decoder that turns any point in that space into a realistic example.",
      "This paper showed how to learn both halves together with plain gradient descent. Its central trick is now used far beyond generative models, and a descendant of its autoencoder sits inside Stable Diffusion.",
    ],
    problem: [
      "A latent-variable model assumes each data point $x$ (say, an image) was produced from some hidden cause $z$ (pose, lighting, identity). To train such a model you need the posterior $p(z \\mid x)$: given an image, which hidden causes probably produced it? For neural network decoders this posterior is intractable; you cannot compute it exactly.",
      "Classical variational inference approximates the posterior, but required working out expectations by hand for each model and did not scale to big datasets. Sampling-based methods were too slow. There was no easy, general way to train deep latent-variable models end to end.",
    ],
    idea: [
      "Kingma and Welling pair two neural networks. An **encoder** looks at $x$ and outputs the parameters of a distribution over codes, a mean and a variance for every dimension of $z$. A **decoder** takes a code and reconstructs the data. Training maximises the **evidence lower bound (ELBO)**, which has two parts: reconstruct the input well, and keep the encoder's distributions close to a simple prior, a standard normal.",
      "The obstacle is that sampling $z$ is random, and you cannot backpropagate through a random draw. The **reparameterisation trick** solves it: instead of sampling $z$ directly, sample noise $\\varepsilon$ from a fixed standard normal and compute $z = \\mu + \\sigma \\odot \\varepsilon$. Now the randomness is an input, and gradients flow through $\\mu$ and $\\sigma$ like any other computation.",
    ],
    steps: [
      { title: "Encode", text: "The encoder maps an input to a mean $\\mu$ and standard deviation $\\sigma$ for each latent dimension: a fuzzy cloud rather than a single point." },
      { title: "Sample with the trick", text: "Draw $\\varepsilon \\sim \\mathcal{N}(0, I)$ and set $z = \\mu + \\sigma \\odot \\varepsilon$, so the sample is differentiable." },
      { title: "Decode", text: "The decoder turns $z$ back into a reconstruction of the input." },
      { title: "Score with the ELBO", text: "Reward accurate reconstruction, and penalise (via KL divergence) clouds that drift far from the standard normal prior." },
      { title: "Generate", text: "After training, throw away the encoder, sample $z$ from the prior, and decode it into a brand-new example." },
    ],
    equation: {
      tex: String.raw`\mathcal{L}(\theta,\phi;x) = \mathbb{E}_{q_\phi(z\mid x)}\big[\log p_\theta(x \mid z)\big] - D_{\mathrm{KL}}\big(q_\phi(z \mid x)\,\|\,p(z)\big)`,
      caption: "The ELBO: a reconstruction term (decode well) minus a KL term (keep the codes organised like the prior). Maximising it trains the encoder $q_\\phi$ and decoder $p_\\theta$ together.",
    },
    results: [
      "The paper demonstrated the method on MNIST digits and the Frey Face dataset. With a two-dimensional latent space, it could lay out the learned 'map' visually: moving smoothly across the map morphed digits into one another and rotated faces, showing the space was continuous and meaningful.",
      "It also showed the method trained faster and reached better bounds than the wake-sleep algorithm and Monte Carlo EM on these benchmarks.",
    ],
    numbers: [
      { value: "2", label: "networks: encoder & decoder" },
      { value: "2", label: "loss terms in the ELBO" },
      { value: "1", label: "trick that made it trainable" },
    ],
    analogy: {
      text: "A librarian summarises every book onto an index card and files it in a cabinet so that similar books are filed near each other. Pick any spot in the cabinet and the librarian can write a plausible book from that location.",
      breaks: "Each book is filed as a fuzzy cloud of possible locations, not a single drawer, and the KL term forces the whole cabinet into a bell-shaped layout. That pressure keeps the space smooth but trades away some detail, which is why VAE images tend to look blurry.",
    },
    legacy: [
      "VAEs became a foundation of probabilistic deep learning and representation learning. Variants such as β-VAE explored disentangled factors, and VQ-VAE introduced discrete codes used in early image and audio generators.",
      "The **reparameterisation trick** is used everywhere randomness must be trained through, from reinforcement learning to Bayesian neural networks. And **latent diffusion** (Stable Diffusion) runs diffusion inside the compressed space of a VAE-style autoencoder to make high-resolution generation affordable.",
    ],
    limits: [
      "Samples from basic VAEs are often blurry compared with GANs or diffusion models, partly because of the simple Gaussian likelihood used for pixels.",
      "With very powerful decoders, models can suffer **posterior collapse**: the decoder ignores $z$ entirely and the latent space carries no information.",
    ],
    related: ["gan", "ddpm", "adam"],
  },
  {
    slug: "seq2seq-attention",
    nickname: "Bahdanau Attention",
    title: "Neural Machine Translation by Jointly Learning to Align and Translate",
    authors: "Dzmitry Bahdanau, Kyunghyun Cho, Yoshua Bengio",
    org: "Université de Montréal",
    year: 2014,
    venue: "ICLR 2015",
    url: "https://arxiv.org/abs/1409.0473",
    category: "Language",
    tldr: "Instead of squeezing a whole sentence into one vector, let the translator look back at the relevant source words for every word it writes. This is the birth of attention.",
    hook: [
      "Every large language model today is built on **attention**. This is the paper where attention, as deep learning knows it, first appeared, three years before 'Attention Is All You Need'.",
      "It fixed a specific, measurable flaw in neural translation, and in doing so introduced the idea that a network can learn *where to look*.",
    ],
    problem: [
      "In 2014, neural machine translation used an **encoder–decoder** design: one recurrent network read the source sentence and compressed it into a single fixed-length vector; a second network generated the translation from that vector alone.",
      "That single vector is a bottleneck. A short sentence fits; a forty-word sentence does not. The authors showed translation quality dropped sharply as sentences got longer. Asking a network to cram an entire sentence's meaning into one list of numbers, and then reconstruct every detail, was simply too much.",
    ],
    idea: [
      "The fix: keep **all** of the encoder's hidden states, one per source word, and let the decoder consult them freely. At each step of writing the translation, the decoder computes a score for every source position: how relevant is this source word to the word I am about to produce? The scores are turned into weights with a softmax, and the decoder receives a **context vector**: the weighted average of the source states.",
      "The scoring function is a small neural network trained jointly with everything else, so the model learns its own soft alignment between languages without ever being given alignment labels. The encoder was also made bidirectional, so each source word's state summarises both its left and right context.",
    ],
    steps: [
      { title: "Encode both ways", text: "A bidirectional RNN reads the source sentence forwards and backwards, producing an annotation $h_j$ for every source word." },
      { title: "Score every source word", text: "Before emitting output word $i$, a small network scores how well each $h_j$ matches the decoder's current state." },
      { title: "Normalise into weights", text: "A softmax turns the scores into attention weights $\\alpha_{ij}$ that sum to one." },
      { title: "Build the context", text: "The context vector $c_i$ is the weighted sum of source annotations, a summary focused on what matters right now." },
      { title: "Emit the next word", text: "The decoder uses its state, the previous word and $c_i$ to predict the next translated word, then repeats." },
    ],
    equation: {
      tex: String.raw`c_i = \sum_{j=1}^{T_x} \alpha_{ij}\, h_j, \qquad \alpha_{ij} = \frac{\exp(e_{ij})}{\sum_{k}\exp(e_{ik})}, \qquad e_{ij} = a(s_{i-1}, h_j)`,
      caption: "Each output step gets its own context $c_i$: a softmax-weighted blend of every source annotation $h_j$, with scores $e_{ij}$ from a learned alignment model $a$.",
    },
    results: [
      "On English-to-French translation, the attention model (called RNNsearch) stayed robust on long sentences where the fixed-vector model collapsed, and its overall BLEU score was comparable to the established phrase-based statistical system (Moses), a first for a purely neural model on this task.",
      "The paper's attention heat maps became iconic. They showed the model learning sensible alignments, including reordering: translating 'European Economic Area' into 'zone économique européenne', where the word order flips.",
    ],
    numbers: [
      { value: "1 → all", label: "from one vector to every source state" },
      { value: "0", label: "alignment labels needed" },
      { value: "3 yrs", label: "before 'Attention Is All You Need'" },
    ],
    analogy: {
      text: "A human translator does not memorise a whole sentence and then write the translation blind. For each word they write, they glance back at the part of the source that matters.",
      breaks: "The model's 'glance' is soft: it looks at every source word at once with different weights, rather than fixing on one. And it learns where to look purely from translation errors, with no notion of grammar or word meaning given to it.",
    },
    legacy: [
      "Attention spread rapidly: to image captioning (attending to image regions), speech recognition and Google's 2016 production translation system. It also made models more interpretable, since you could inspect what they attended to.",
      "Most importantly, it planted the question the Transformer answered: if attention is doing the useful work, do we need the recurrent network at all?",
    ],
    limits: [
      "The model was still built on RNNs, so it processed words sequentially and was slow to train.",
      "Attention weights are an intuitive picture but not a full explanation of the model's reasoning; later research cautioned against reading them too literally.",
    ],
    related: ["transformer", "lstm", "bert"],
  },
];
