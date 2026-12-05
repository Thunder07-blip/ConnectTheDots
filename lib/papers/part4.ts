import type { Paper } from "./types";

export const PART4: Paper[] = [
  {
    slug: "gpt3",
    nickname: "GPT-3",
    title: "Language Models are Few-Shot Learners",
    authors: "Tom B. Brown, Benjamin Mann, Nick Ryder, Melanie Subbiah, Jared Kaplan, Prafulla Dhariwal, et al.",
    org: "OpenAI",
    year: 2020,
    venue: "NeurIPS 2020",
    url: "https://arxiv.org/abs/2005.14165",
    category: "Language",
    tldr: "Scale a next-word predictor to 175 billion parameters and it can perform new tasks just from a few examples written in the prompt, without any retraining.",
    hook: [
      "Before GPT-3, using a language model for a new task meant collecting a labelled dataset and fine-tuning the model. After GPT-3, you could often just **describe the task and show a few examples** in plain text.",
      "That shift, from training to prompting, is the foundation of how billions of people now use AI, and it emerged from a model that was simply trained to predict the next word, at a scale nobody had tried before.",
    ],
    problem: [
      "The BERT era's 'pre-train then fine-tune' recipe worked, but every task still needed thousands of labelled examples, and fine-tuned models could latch onto quirks of their narrow datasets.",
      "Humans do not work that way. Tell a person 'translate these into French' and show them two examples, and they can do it. The question was whether a language model could do the same: learn a task from its context alone.",
    ],
    idea: [
      "GPT-3 is a **decoder-only Transformer**, the same basic design as GPT-2, but with **175 billion parameters**, more than ten times any previous dense language model. It has 96 layers, 96 attention heads and a context window of 2,048 tokens, and it was trained on around 300 billion tokens drawn from filtered Common Crawl, books, Wikipedia and web text. Its only objective: predict the next token.",
      "The paper's focus is **in-context learning**. Without changing any weights, you place a task description and a few examples in the prompt and let the model continue. The authors evaluated three settings: **zero-shot** (instruction only), **one-shot** (one example) and **few-shot** (typically 10 to 100 examples, as many as fit in the context). They trained eight model sizes, from 125 million to 175 billion parameters, to see how this ability changes with scale.",
    ],
    steps: [
      { title: "Pre-train on next-token prediction", text: "Train the 175B-parameter Transformer on about 300 billion tokens of text, learning to predict each token from the ones before it." },
      { title: "Write a prompt", text: "Describe the task in natural language, for example 'Translate English to French:'." },
      { title: "Add examples", text: "Include zero, one or a few solved examples, such as 'sea otter → loutre de mer'." },
      { title: "Add the query", text: "Finish with a new input and let the model continue the pattern." },
      { title: "Read the continuation", text: "The model's next tokens are its answer. No gradient update ever happens." },
    ],
    equation: {
      tex: String.raw`P(x_1, \dots, x_T) = \prod_{t=1}^{T} P(x_t \mid x_1, \dots, x_{t-1})`,
      caption: "The entire training objective: model text one token at a time. Everything GPT-3 does, from translation to arithmetic, is framed as continuing a sequence.",
    },
    results: [
      "Few-shot performance improved smoothly and steeply with model size. On some benchmarks the 175B model rivalled fine-tuned systems; for example it reached 71.2% on the TriviaQA question-answering benchmark in the few-shot setting. It could unscramble words, use a made-up word in a sentence after seeing its definition once, and do simple arithmetic.",
      "In one striking experiment, people tried to tell whether short news articles were written by GPT-3 or by humans. For the largest model their accuracy was about 52%, barely better than chance.",
    ],
    numbers: [
      { value: "175B", label: "parameters" },
      { value: "300B", label: "training tokens" },
      { value: "52%", label: "human accuracy spotting its news articles" },
    ],
    analogy: {
      text: "Someone who has read an enormous library can be shown three examples of a pattern, such as English words with their French translations, and continue it for a fourth.",
      breaks: "The model does not actually learn anything lasting from the examples: its weights never change, and the next prompt starts from scratch. It continues text in a plausible way, which is not the same as checking whether the result is true; it can confidently invent facts.",
    },
    legacy: [
      "GPT-3 established **prompting** and in-context learning as a new way to program computers, spawned the API-driven AI industry and led directly to InstructGPT and ChatGPT. It also turned 'scale' into an explicit research strategy.",
      "Its paper was unusually frank about risks, with long sections on misuse, bias, energy use and data contamination, setting a template for later model reports.",
    ],
    limits: [
      "GPT-3 struggled with some reasoning tasks, such as natural-language inference and multi-step arithmetic, and often lost coherence over long passages. It frequently produced fluent but false statements.",
      "It reflected biases in its training data, was extremely expensive to train and run, and did not reliably follow instructions; it continued text rather than trying to help. Fixing that last problem was the goal of InstructGPT.",
    ],
    related: ["scaling-laws", "instructgpt", "transformer"],
  },
  {
    slug: "ddpm",
    nickname: "Diffusion Models",
    title: "Denoising Diffusion Probabilistic Models",
    authors: "Jonathan Ho, Ajay Jain, Pieter Abbeel",
    org: "UC Berkeley",
    year: 2020,
    venue: "NeurIPS 2020",
    url: "https://arxiv.org/abs/2006.11239",
    category: "Generative",
    tldr: "Destroy images by adding noise step by step, train a network to undo one small step, and then generate new images by starting from pure noise and denoising a thousand times.",
    hook: [
      "Every image from DALL·E 2, Imagen, Midjourney and Stable Diffusion, and the video from systems like Sora, comes from a model that learned to remove noise. This paper made that idea work.",
      "Diffusion models had been proposed in 2015, but their samples were not competitive. Ho, Jain and Abbeel found a simple formulation that produced images rivalling the best GANs, without the instability of adversarial training.",
    ],
    problem: [
      "In 2020 the highest-quality image generators were GANs, which were powerful but unstable and prone to covering only part of the data (mode collapse). Likelihood-based models such as VAEs and autoregressive models trained reliably but produced lower-quality or very slow samples.",
      "Diffusion probabilistic models (Sohl-Dickstein et al., 2015) offered a principled alternative grounded in physics-style processes, but nobody had shown they could generate high-quality images.",
    ],
    idea: [
      "Define a **forward process** that gradually adds a little Gaussian noise to an image over many steps ($T = 1000$), until it is indistinguishable from pure static. This process has no learnable parts. Then train a neural network for the **reverse process**: given a noisy image and the step number, remove a little of the noise.",
      "The paper's key simplification is to train the network to **predict the noise** that was added, using a plain mean-squared-error loss. Because the forward process is Gaussian, you can jump to any noise level in one shot, so training simply picks a random image, a random step and random noise, and asks the network (a U-Net) to identify the noise. The authors showed this objective connects diffusion to denoising score matching and Langevin dynamics, unifying two lines of research.",
    ],
    steps: [
      { title: "Pick a training image", text: "Start from a real image $x_0$." },
      { title: "Noise it to a random level", text: "Choose a step $t$ and noise $\\varepsilon$, and compute the noisy image $x_t$ directly in closed form." },
      { title: "Predict the noise", text: "The U-Net receives $x_t$ and $t$ and outputs its estimate of $\\varepsilon$." },
      { title: "Minimise the error", text: "Train with the squared difference between the true and predicted noise. That is the whole training loop." },
      { title: "Generate by denoising", text: "To create an image, start from pure noise $x_T$ and apply the network 1,000 times, removing a bit of predicted noise (and adding a little fresh randomness) at each step." },
    ],
    equation: {
      tex: String.raw`\mathcal{L} = \mathbb{E}_{t,\,x_0,\,\varepsilon}\Big[\big\| \varepsilon - \varepsilon_\theta\big(\sqrt{\bar\alpha_t}\, x_0 + \sqrt{1-\bar\alpha_t}\,\varepsilon,\ t\big) \big\|^2\Big]`,
      caption: "Mix the clean image $x_0$ with noise $\\varepsilon$ according to the schedule $\\bar\\alpha_t$, and train the network $\\varepsilon_\\theta$ to recover exactly the noise that was added.",
    },
    results: [
      "On CIFAR-10 the model achieved an FID of **3.17**, the best of any generative model at the time, including GANs, and an Inception score of 9.46. On 256×256 LSUN bedrooms and churches and on CelebA-HQ faces, its samples were comparable in quality to ProgressiveGAN.",
      "The authors also showed diffusion models naturally perform **progressive generation**: early denoising steps decide the large-scale layout, later steps fill in fine details.",
    ],
    numbers: [
      { value: "1,000", label: "denoising steps" },
      { value: "3.17", label: "FID on CIFAR-10" },
      { value: "1", label: "simple MSE loss" },
    ],
    analogy: {
      text: "A sculptor is handed a block of pure static and, chip by chip, removes what does not belong until an image emerges.",
      breaks: "The model never plans the whole image. At each step it only estimates which part of the current picture is noise, and the final image emerges from a thousand small guesses. Start from different random noise and you get a different image every time.",
    },
    legacy: [
      "Diffusion quickly became the dominant approach to image generation. Improvements followed fast: DDIM for faster sampling, guided diffusion that beat GANs on ImageNet, classifier-free guidance for steering with text, and **latent diffusion** (Stable Diffusion), which runs the process in a compressed latent space to make it affordable.",
      "The same idea now generates video, audio, 3D shapes, robot actions and protein structures.",
    ],
    limits: [
      "Sampling originally required 1,000 sequential network evaluations, making generation slow. Later samplers and distillation methods cut this to a handful of steps.",
      "The original model generated images without text control; conditioning on prompts came in later work.",
    ],
    related: ["gan", "vae", "clip"],
  },
  {
    slug: "vit",
    nickname: "Vision Transformer",
    title: "An Image is Worth 16x16 Words: Transformers for Image Recognition at Scale",
    authors: "Alexey Dosovitskiy, Lucas Beyer, Alexander Kolesnikov, Dirk Weissenborn, Xiaohua Zhai, et al.",
    org: "Google Research, Brain Team",
    year: 2020,
    venue: "ICLR 2021",
    url: "https://arxiv.org/abs/2010.11929",
    category: "Vision",
    tldr: "Cut an image into 16×16 patches, treat each patch like a word and feed the sequence to a standard Transformer. With enough training data it beats the best convolutional networks.",
    hook: [
      "For a decade, computer vision meant convolutional networks. This paper asked a provocative question: what if you threw away convolutions and used the plain Transformer from language, almost unchanged?",
      "The answer reshaped the field. Today Vision Transformers are the image encoders inside CLIP, many image generators and the multimodal models that can 'see'.",
    ],
    problem: [
      "Transformers had taken over language, but applying self-attention directly to pixels is impractical: a 224×224 image has over 50,000 pixels, and attention cost grows with the square of the number of tokens.",
      "Earlier attempts to bring attention into vision either combined it with convolutions or used specialised attention patterns that were hard to run efficiently. Convolutional networks, meanwhile, have built-in assumptions, or **inductive biases**, such as locality (nearby pixels matter most) that make them data-efficient.",
    ],
    idea: [
      "Split the image into fixed-size patches, 16×16 pixels, so a 224×224 image becomes **196 patches**. Flatten each patch and project it linearly into a vector: this is the image equivalent of a word embedding. Add learnable **position embeddings** so the model knows where each patch came from, prepend a special [CLS] token whose final state is used for classification, and feed the sequence into a standard Transformer encoder.",
      "The surprising part is what the paper found about data. Trained only on ImageNet (1.3 million images), ViT does slightly worse than comparable ResNets, because it lacks their built-in assumptions about images. Pre-trained on much larger datasets, such as Google's internal JFT-300M with 303 million images, it **overtakes** them. With enough data, learned structure beats built-in structure.",
    ],
    steps: [
      { title: "Patchify", text: "Cut the image into a grid of 16×16-pixel patches." },
      { title: "Embed", text: "Flatten each patch and map it to a vector with a shared linear projection." },
      { title: "Add position and [CLS]", text: "Add learnable position embeddings and prepend a classification token." },
      { title: "Run a Transformer encoder", text: "Standard layers of multi-head self-attention and MLPs let every patch exchange information with every other patch, even in the first layer." },
      { title: "Classify", text: "Read the final [CLS] representation through a small head to predict the image's class; fine-tune on the target dataset." },
    ],
    equation: {
      tex: String.raw`z_0 = \big[\,x_{\text{class}};\; x_p^1 E;\; x_p^2 E;\; \dots;\; x_p^N E\,\big] + E_{\text{pos}}`,
      caption: "The input sequence: a class token followed by $N$ projected patches ($E$ is the shared patch embedding), plus position embeddings. From here on it is a standard Transformer.",
    },
    results: [
      "Pre-trained on JFT-300M, the largest ViT reached **88.55%** top-1 accuracy on ImageNet, matching or beating the best convolutional networks, while needing substantially less compute to pre-train.",
      "Visualisations showed that some attention heads look at the whole image from the very first layer, and that the model learns position embeddings that recover the 2D grid structure on its own.",
    ],
    numbers: [
      { value: "16×16", label: "pixels per patch" },
      { value: "196", label: "tokens for a 224×224 image" },
      { value: "88.55%", label: "ImageNet top-1 accuracy" },
    ],
    analogy: {
      text: "Reading an image like a sentence: each puzzle piece is a 'word', and the model works out how the pieces relate to understand the whole picture.",
      breaks: "Words come in a meaningful order with grammar; patches have neither. The model has to learn from data that neighbouring patches are related, which is exactly why it needs so much more training data than a convolutional network.",
    },
    legacy: [
      "ViT unified the architecture used for text and images, which made multimodal models far simpler to build. It became the image encoder in CLIP, the backbone of self-supervised methods like DINO and masked autoencoders, the basis of Meta's Segment Anything, and the vision component of many multimodal LLMs.",
      "Follow-ups made it more practical: DeiT trained ViTs on ImageNet alone with distillation and augmentation, and Swin Transformer added hierarchical, local windows for dense tasks like detection.",
    ],
    limits: [
      "Without large-scale pre-training or heavy augmentation, ViTs are data-hungry and underperform convolutional networks.",
      "Attention cost still grows quadratically with the number of patches, which makes high-resolution images expensive.",
    ],
    related: ["transformer", "resnet", "clip"],
  },
  {
    slug: "clip",
    nickname: "CLIP",
    title: "Learning Transferable Visual Models From Natural Language Supervision",
    authors: "Alec Radford, Jong Wook Kim, Chris Hallacy, Aditya Ramesh, Gabriel Goh, Sandhini Agarwal, et al.",
    org: "OpenAI",
    year: 2021,
    venue: "ICML 2021",
    url: "https://arxiv.org/abs/2103.00020",
    category: "Vision",
    tldr: "Train an image encoder and a text encoder to match 400 million internet images with their captions, and you get a model that can recognise almost anything you can describe in words, with no task-specific training.",
    hook: [
      "Traditional image classifiers can only name the categories they were trained on. CLIP can classify images into categories it has never been explicitly taught, simply because you can write those categories down in English.",
      "It became the bridge between language and vision: the text encoder that steers Stable Diffusion, the image understanding inside DALL·E 2, and a building block of many multimodal systems.",
    ],
    problem: [
      "State-of-the-art vision models were trained on datasets with a fixed set of labels, such as ImageNet's 1,000 classes. Adding a new category meant collecting and labelling new data. And these models were brittle: accuracy dropped sharply on sketches, cartoons or photos taken in different conditions.",
      "The internet, meanwhile, holds billions of images paired with free-form text: captions, alt text, titles. That text is a far richer and more flexible source of supervision than a list of class labels, if you can learn from it.",
    ],
    idea: [
      "CLIP trains two encoders side by side: an **image encoder** (a ResNet or a Vision Transformer) and a **text encoder** (a Transformer). Both map their input into the same shared embedding space. The training data is 400 million (image, text) pairs collected from the internet.",
      "The objective is **contrastive**. In each batch of $N$ pairs, the model computes the similarity between every image and every caption, an $N \\times N$ grid, and is trained to make the $N$ true pairs score highest and the $N^2 - N$ mismatched pairs score low. This is far more efficient than trying to generate the exact caption word by word. To classify a new image, you write each candidate label as a sentence, such as 'a photo of a dog', embed them all, and pick the one closest to the image: **zero-shot classification**.",
    ],
    steps: [
      { title: "Collect image–text pairs", text: "Gather 400 million images with their accompanying text from the internet." },
      { title: "Encode both", text: "The image encoder and text encoder each produce an embedding vector, projected into a shared space." },
      { title: "Compare everything", text: "Compute the cosine similarity between every image and every text in the batch (batches of 32,768)." },
      { title: "Contrast", text: "Train so that each image matches its own caption and not the others, and vice versa (a symmetric cross-entropy loss)." },
      { title: "Classify by description", text: "For a new task, turn class names into prompts, embed them, and choose the prompt most similar to the image." },
    ],
    equation: {
      tex: String.raw`\mathcal{L}_{\text{img}} = -\frac{1}{N}\sum_{i=1}^{N} \log \frac{\exp\big(\mathrm{sim}(I_i, T_i)/\tau\big)}{\sum_{j=1}^{N} \exp\big(\mathrm{sim}(I_i, T_j)/\tau\big)}`,
      caption: "For each image $I_i$, its own caption $T_i$ should win a softmax over all captions in the batch. The same loss is applied in the text-to-image direction, and $\\tau$ is a learned temperature.",
    },
    results: [
      "Without using any of ImageNet's 1.28 million labelled training images, zero-shot CLIP reached **76.2%** top-1 accuracy on ImageNet, matching the original fully supervised ResNet-50.",
      "It was also far more **robust**: on distribution-shifted versions of ImageNet, such as sketches and renditions, it held up much better than supervised models with the same ImageNet accuracy. Across more than 30 datasets, zero-shot CLIP was competitive with supervised baselines on many tasks.",
    ],
    numbers: [
      { value: "400M", label: "image–text pairs" },
      { value: "76.2%", label: "zero-shot ImageNet accuracy" },
      { value: "32,768", label: "pairs per training batch" },
    ],
    analogy: {
      text: "A giant matching game: shuffle millions of photos and captions, and learn to pair each photo with the caption that belongs to it.",
      breaks: "CLIP learns the matches statistically, without understanding objects the way people do. It struggles to count objects and can be fooled by text written in the image: label an apple 'iPod' and it may well call it an iPod.",
    },
    legacy: [
      "CLIP's shared image–text space became infrastructure. Its text encoder conditions text-to-image models such as Stable Diffusion; DALL·E 2 generates images from CLIP embeddings; and CLIP-style encoders power open-vocabulary detection, image search, content filtering and the vision side of many multimodal LLMs.",
      "It also popularised **prompt engineering for vision**: the authors found that wording labels as 'a photo of a {label}' noticeably improved accuracy.",
    ],
    limits: [
      "CLIP is weak at counting, fine-grained distinctions (such as car models or flower species), spatial relationships and abstract tasks.",
      "Trained on unfiltered web data, it absorbs social biases, and it is vulnerable to typographic attacks where written words override what is actually pictured.",
    ],
    related: ["vit", "ddpm", "word2vec"],
  },
  {
    slug: "instructgpt",
    nickname: "InstructGPT (RLHF)",
    title: "Training language models to follow instructions with human feedback",
    authors: "Long Ouyang, Jeff Wu, Xu Jiang, Diogo Almeida, Carroll L. Wainwright, Pamela Mishkin, et al.",
    org: "OpenAI",
    year: 2022,
    venue: "NeurIPS 2022",
    url: "https://arxiv.org/abs/2203.02155",
    category: "Reinforcement learning",
    tldr: "Fine-tune a language model on human demonstrations, train a reward model on human rankings and then optimise the model with reinforcement learning. A 1.3B model trained this way was preferred over the 175B GPT-3.",
    hook: [
      "GPT-3 was brilliant at continuing text and frustrating as an assistant: ask it a question and it might ask you three more. This paper describes the recipe that turned a raw language model into a helpful one.",
      "Released in early 2022, it is the method behind **ChatGPT**, which launched that November and became the fastest-growing consumer app in history at the time.",
    ],
    problem: [
      "A language model is trained to predict the next token on internet text. That objective is not the same as 'do what the user asked, truthfully and safely'. GPT-3 would often ignore instructions, invent facts, or produce toxic or biased text, because those continuations are plausible on the internet.",
      "The authors call this a problem of **alignment**: the model's training objective is misaligned with what its users actually want. Making the model bigger does not fix it.",
    ],
    idea: [
      "Use human judgment directly as the training signal, in three stages. First, **supervised fine-tuning (SFT)**: human labellers write high-quality responses to prompts, and the model is fine-tuned to imitate them. Second, a **reward model**: for each prompt, the model produces several responses, labellers rank them from best to worst, and a separate model learns to predict which responses humans prefer.",
      "Third, **reinforcement learning from human feedback (RLHF)**: the language model generates responses, the reward model scores them, and the policy is updated with the PPO algorithm to earn higher reward. A penalty keeps the model close to the SFT version, so it cannot drift into strange text that merely games the reward model. A variant called PPO-ptx also mixes in ordinary pre-training updates to avoid losing performance on standard benchmarks.",
    ],
    steps: [
      { title: "Collect demonstrations", text: "Labellers write ideal answers for about 13,000 prompts, many drawn from real API usage, and the model is fine-tuned on them (SFT)." },
      { title: "Collect comparisons", text: "For about 33,000 prompts, labellers rank several model outputs from best to worst." },
      { title: "Train a reward model", text: "A model learns to give higher scores to the responses labellers preferred." },
      { title: "Optimise with PPO", text: "The policy generates answers, receives reward model scores and is updated to increase them, minus a KL penalty for straying from the SFT model." },
      { title: "Evaluate with people", text: "Labellers compare outputs from different models on held-out prompts to measure which they prefer." },
    ],
    equation: {
      tex: String.raw`\max_{\pi}\ \mathbb{E}_{x,\, y \sim \pi}\big[\, r_\phi(x, y) \,\big] \;-\; \beta\, D_{\mathrm{KL}}\big(\pi(\cdot \mid x)\,\|\,\pi^{\text{SFT}}(\cdot \mid x)\big)`,
      caption: "Maximise the reward model's score $r_\\phi$ while a KL penalty, weighted by $\\beta$, keeps the policy $\\pi$ close to the supervised model so it cannot exploit the reward model with odd outputs.",
    },
    results: [
      "Labellers preferred outputs from the **1.3-billion-parameter** InstructGPT over the **175-billion-parameter** GPT-3, despite it having over 100 times fewer parameters. The 175B InstructGPT was preferred to 175B GPT-3 about 85% of the time.",
      "InstructGPT made up facts less often on closed-domain tasks, was more truthful on the TruthfulQA benchmark and produced less toxic output when asked to be respectful, with only small regressions on standard NLP benchmarks.",
    ],
    numbers: [
      { value: "1.3B > 175B", label: "smaller aligned model preferred" },
      { value: "3", label: "stages: SFT, reward model, PPO" },
      { value: "~40", label: "contract labellers" },
    ],
    analogy: {
      text: "An apprentice first copies examples of excellent work, then keeps practising while a coach ranks their attempts, gradually learning what the coach considers good.",
      breaks: "The 'coach' is not a person but a learned reward model, an imperfect stand-in for human judgment. Push too hard on pleasing it and the model learns to exploit its blind spots (reward hacking), which is why the KL penalty keeps the model on a leash.",
    },
    legacy: [
      "RLHF became the standard final stage of training for chat assistants, including ChatGPT and its competitors. It also opened a research area exploring simpler or more scalable alternatives: Direct Preference Optimisation (DPO) skips the separate reward model, and AI feedback approaches such as Constitutional AI use model-generated critiques guided by written principles.",
      "The paper also shifted the focus of the field: how a model is **aligned** after pre-training matters as much to users as how large it is.",
    ],
    limits: [
      "The model is aligned to the preferences of a small group of labellers and the researchers who instructed them, not to everyone's values. Its outputs can still be wrong, biased or harmful, especially when users try to elicit that.",
      "Reward models can be gamed, and RLHF can make models overly verbose or agreeable. The paper is explicit that this is a step toward alignment, not a solution.",
    ],
    related: ["gpt3", "dqn", "scaling-laws"],
  },
];
