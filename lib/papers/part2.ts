import type { Paper } from "./types";

export const PART2: Paper[] = [
  {
    slug: "gan",
    nickname: "GANs",
    title: "Generative Adversarial Nets",
    authors: "Ian J. Goodfellow, Jean Pouget-Abadie, Mehdi Mirza, Bing Xu, David Warde-Farley, Sherjil Ozair, Aaron Courville, Yoshua Bengio",
    org: "Université de Montréal",
    year: 2014,
    venue: "NeurIPS 2014",
    url: "https://arxiv.org/abs/1406.2661",
    category: "Generative",
    tldr: "Train two networks against each other, a forger that creates fake data and a detective that spots fakes, until the forgeries become indistinguishable from the real thing.",
    hook: [
      "The faces on 'this person does not exist', the first wave of convincing deepfakes and years of AI art all trace back to one idea: let two neural networks **compete**.",
      "The story goes that Ian Goodfellow came up with it during a discussion at a Montréal bar and coded the first version that night. It worked on the first try.",
    ],
    problem: [
      "A generative model should produce new samples that look like they came from the training data. Before GANs, the leading approaches tried to write down the probability of each data point explicitly, and for rich data like images that probability involves intractable sums. Methods such as Boltzmann machines relied on slow Markov-chain sampling that mixed poorly.",
      "The field needed a way to train a generator that only had to *produce* samples, without ever computing how likely they were.",
    ],
    idea: [
      "A GAN has two players. The **generator** $G$ takes random noise $z$ and turns it into a sample, say an image. The **discriminator** $D$ looks at an image and outputs the probability that it is real rather than generated.",
      "They are trained in alternation. $D$ learns to label real images 1 and generated images 0. $G$ learns to make $D$ call its outputs real. Neither needs an explicit likelihood: the discriminator *is* the learned measure of realism, and it keeps getting sharper as the generator improves. The paper proved that if both have enough capacity, the game's equilibrium is reached exactly when the generator's distribution equals the data distribution, at which point the discriminator can only guess, outputting 1/2 everywhere.",
    ],
    steps: [
      { title: "Sample noise", text: "Draw a random vector $z$, for example from a uniform or normal distribution." },
      { title: "Generate", text: "The generator maps $z$ to a fake sample $G(z)$." },
      { title: "Discriminate", text: "The discriminator scores a batch of real samples and a batch of fakes." },
      { title: "Update the detective", text: "Adjust $D$ to raise its scores on real data and lower them on fakes." },
      { title: "Update the forger", text: "Adjust $G$, through the discriminator's gradients, so that $D$ scores its fakes as real. In practice $G$ maximises $\\log D(G(z))$, a 'non-saturating' version the paper recommends because it gives strong gradients early in training." },
    ],
    equation: {
      tex: String.raw`\min_G \max_D \; \mathbb{E}_{x \sim p_{\text{data}}}\big[\log D(x)\big] + \mathbb{E}_{z \sim p_z}\big[\log\big(1 - D(G(z))\big)\big]`,
      caption: "A two-player minimax game. $D$ tries to maximise the value (classify correctly); $G$ tries to minimise it (fool $D$). At the optimum this amounts to minimising the Jensen–Shannon divergence between real and generated data.",
    },
    results: [
      "The original paper showed samples on MNIST digits, the Toronto Face Database and CIFAR-10. By today's standards they are small and blurry, but they were competitive with the best generative models of the time and required no Markov chains during training or sampling.",
      "The paper's main contributions were theoretical and conceptual: the adversarial framework, the proof of the global optimum, and the demonstration that the whole system trains with ordinary backpropagation.",
    ],
    numbers: [
      { value: "2", label: "networks in competition" },
      { value: "½", label: "discriminator output at equilibrium" },
      { value: "0", label: "likelihoods computed" },
    ],
    analogy: {
      text: "A counterfeiter prints fake banknotes while a police detective learns to spot them. Each improvement by one forces the other to improve, until the fakes are perfect.",
      breaks: "A real counterfeiter can study genuine notes. The generator never sees a single real image; it only learns from the detective's gradients. And unlike the story, the two often fail to settle down: training can oscillate, or the forger can find one fake that works and print only that (mode collapse).",
    },
    legacy: [
      "GANs dominated image generation for years: DCGAN made them stable with convolutions, pix2pix and CycleGAN translated between image domains, and NVIDIA's StyleGAN produced photorealistic faces. Yann LeCun called adversarial training 'the most interesting idea in the last 10 years in machine learning.'",
      "The adversarial idea spread to domain adaptation, data augmentation, super-resolution and robustness research.",
    ],
    limits: [
      "Training is notoriously unstable and sensitive to architecture and hyperparameters. **Mode collapse**, where the generator covers only a few kinds of output, is common.",
      "GANs give no likelihood, which makes them hard to evaluate (metrics such as FID were invented later). For large-scale image generation they have largely been overtaken by diffusion models.",
    ],
    related: ["vae", "ddpm", "alexnet"],
  },
  {
    slug: "adam",
    nickname: "Adam",
    title: "Adam: A Method for Stochastic Optimization",
    authors: "Diederik P. Kingma, Jimmy Ba",
    org: "University of Amsterdam · University of Toronto",
    year: 2014,
    venue: "ICLR 2015",
    url: "https://arxiv.org/abs/1412.6980",
    category: "Training",
    tldr: "Give every parameter its own adaptive step size, using running averages of the gradient and its square, and training becomes faster and far less fiddly.",
    hook: [
      "If you have trained a neural network in the last decade, you almost certainly used Adam, or its close cousin AdamW, which trains essentially every large language model today.",
      "It is one of the most cited papers in all of science, and it fits its key algorithm into eight lines of pseudocode.",
    ],
    problem: [
      "Neural networks learn by gradient descent: compute how the loss changes with each parameter, then step downhill. Plain stochastic gradient descent (SGD) uses one learning rate for every parameter. Too large and training diverges; too small and it crawls. Finding the right value takes many expensive trial runs.",
      "Worse, one size does not fit all. Some parameters get large, noisy gradients; others get tiny or rare ones (common with sparse features such as word embeddings). A single global learning rate serves neither well.",
    ],
    idea: [
      "Adam combines two earlier ideas. **Momentum** keeps a running average of recent gradients (the 'first moment'), so steps follow a consistent direction instead of jittering. **RMSProp** keeps a running average of squared gradients (the 'second moment') and divides each step by its square root, so parameters with consistently large gradients take smaller steps and parameters with small gradients take relatively larger ones.",
      "The name comes from **ada**ptive **m**oment estimation. One subtle but important addition is **bias correction**: both averages start at zero, which would make early steps too small, so Adam rescales them during the first iterations.",
    ],
    steps: [
      { title: "Compute the gradient", text: "Get $g_t$, the gradient of the loss on the current mini-batch." },
      { title: "Update the first moment", text: "$m_t = \\beta_1 m_{t-1} + (1-\\beta_1) g_t$, a smoothed direction (default $\\beta_1 = 0.9$)." },
      { title: "Update the second moment", text: "$v_t = \\beta_2 v_{t-1} + (1-\\beta_2) g_t^2$, a smoothed size of recent gradients (default $\\beta_2 = 0.999$)." },
      { title: "Correct the bias", text: "Divide by $1-\\beta_1^t$ and $1-\\beta_2^t$ so early estimates are not dragged toward zero." },
      { title: "Take a scaled step", text: "Move each parameter by the corrected momentum divided by the square root of the corrected second moment, times the learning rate (default 0.001)." },
    ],
    equation: {
      tex: String.raw`\theta_t = \theta_{t-1} - \alpha \,\frac{\hat{m}_t}{\sqrt{\hat{v}_t} + \epsilon}`,
      caption: "Each parameter's step is its smoothed gradient $\\hat{m}_t$ divided by its typical gradient size $\\sqrt{\\hat{v}_t}$. The ratio is roughly scale-free, which is why the default learning rate works across so many problems.",
    },
    results: [
      "The paper compared Adam with SGD with Nesterov momentum, AdaGrad and RMSProp on logistic regression, multilayer networks on MNIST, convolutional networks on CIFAR-10 and a variational autoencoder. Adam converged as fast as or faster than the alternatives in every experiment, and handled sparse gradients well.",
      "Just as important, its default hyperparameters ($\\alpha = 0.001$, $\\beta_1 = 0.9$, $\\beta_2 = 0.999$, $\\epsilon = 10^{-8}$) worked out of the box on a wide range of problems.",
    ],
    numbers: [
      { value: "0.9 / 0.999", label: "default β₁ / β₂" },
      { value: "2", label: "running averages per parameter" },
      { value: "8", label: "lines of pseudocode" },
    ],
    analogy: {
      text: "A hiker descending a foggy mountain remembers which way they have been heading (momentum) and shortens their stride on stretches where the ground has been treacherous (adaptive step size).",
      breaks: "Adam is really millions of independent hikers, one per parameter, each walking in a single dimension. And 'treacherous' just means 'large recent gradients'; Adam does not measure the true curvature of the landscape.",
    },
    legacy: [
      "Adam became the default optimiser in deep learning because it is robust and needs little tuning. **AdamW** (Loshchilov and Hutter, 2017) fixed how weight decay interacts with the adaptive scaling, and it is the standard choice for training Transformers and LLMs.",
      "Its success spurred a whole literature of adaptive optimisers, and recent alternatives such as Lion and Shampoo are usually benchmarked against it.",
    ],
    limits: [
      "The original convergence proof contained an error; Reddi et al. (2018) showed Adam can fail to converge on some problems and proposed AMSGrad as a fix.",
      "In some settings, especially image classification, well-tuned SGD with momentum generalises slightly better. Adam also stores two extra numbers per parameter, which matters for memory when models have billions of weights.",
    ],
    related: ["batchnorm", "dropout", "scaling-laws"],
  },
  {
    slug: "dropout",
    nickname: "Dropout",
    title: "Dropout: A Simple Way to Prevent Neural Networks from Overfitting",
    authors: "Nitish Srivastava, Geoffrey Hinton, Alex Krizhevsky, Ilya Sutskever, Ruslan Salakhutdinov",
    org: "University of Toronto",
    year: 2014,
    venue: "Journal of Machine Learning Research",
    url: "https://jmlr.org/papers/v15/srivastava14a.html",
    category: "Training",
    tldr: "Randomly switch off half the neurons on every training step, so no neuron can rely on any other. The network becomes a cheap ensemble of exponentially many smaller networks and overfits far less.",
    hook: [
      "Some of the most important ideas in deep learning are almost embarrassingly simple. Dropout is a single line of code: during training, randomly set some activations to zero.",
      "It was a key ingredient in AlexNet, and the original Transformer still applied dropout at a rate of 0.1 throughout.",
    ],
    problem: [
      "Large neural networks have enough capacity to memorise their training data, noise included. They then do brilliantly on training examples and poorly on new ones; this is **overfitting**.",
      "A classic remedy is an **ensemble**: train many different models and average their predictions. Ensembles generalise better, but training and running dozens of huge networks is expensive. The authors also pointed to a subtler problem they called **co-adaptation**: neurons that learn to fix each other's mistakes in fragile ways that only work on the training set.",
    ],
    idea: [
      "On every training example, each unit is kept with probability $p$ (for example 0.5 for hidden units, 0.8 for inputs) and otherwise temporarily removed, along with its connections. Each step therefore trains a different 'thinned' network sampled from the full one, and all of them share weights.",
      "A network with $n$ units contains $2^n$ possible thinned networks, so dropout trains an astronomically large ensemble at roughly the cost of one model. At test time no units are dropped; instead the weights are scaled by $p$ so each unit's expected output matches training. This single network approximates averaging the whole ensemble. (Modern code usually does the equivalent 'inverted dropout': scale up by $1/p$ during training and do nothing at test time.)",
    ],
    steps: [
      { title: "Choose a keep probability", text: "Typical values: 0.5 for hidden layers, 0.8 for inputs, or a drop rate of 0.1 in Transformers." },
      { title: "Sample a mask", text: "For each training example, draw a random 0/1 mask over the units: each is 1 with probability $p$." },
      { title: "Train the thinned network", text: "Multiply activations by the mask, run forward and backward passes, and update only the surviving units' weights." },
      { title: "Repeat with a new mask", text: "Every example and every step uses a different random subnetwork." },
      { title: "Use the full network at test time", text: "Turn dropout off and scale appropriately, so predictions approximate the average of all thinned networks." },
    ],
    equation: {
      tex: String.raw`r_j \sim \mathrm{Bernoulli}(p), \qquad \tilde{y} = r \odot y`,
      caption: "Each unit's output $y_j$ is multiplied by an independent random keep/drop variable $r_j$. That is the whole method.",
    },
    results: [
      "The paper reported improvements across vision (MNIST, CIFAR-10, CIFAR-100, SVHN, ImageNet), speech recognition (TIMIT), document classification (Reuters) and computational biology, often setting new state-of-the-art results at the time.",
      "It also showed that dropout produces sparser, more independent features: the learned hidden units look like cleaner, more interpretable detectors than those learned without it.",
    ],
    numbers: [
      { value: "0.5", label: "typical keep rate for hidden units" },
      { value: "2ⁿ", label: "thinned networks sharing weights" },
      { value: "0.1", label: "dropout rate in the original Transformer" },
    ],
    analogy: {
      text: "Imagine a team where, every day, a random half of the members call in sick. Nobody can rely on one star colleague, so everyone learns to be useful on their own and the team as a whole becomes resilient.",
      breaks: "The 'sick list' changes on every single training example, thousands of times per second. And at test time everyone shows up, but each contributes a scaled-down share of their usual effort. No real team works like that, which is exactly why the trick is so cheap.",
    },
    legacy: [
      "Dropout became a standard regulariser in fully connected and recurrent networks and in Transformers. Gal and Ghahramani (2016) showed it can be read as approximate Bayesian inference: keeping dropout on at test time and averaging several runs ('MC dropout') gives a measure of the model's uncertainty.",
      "It inspired a family of 'noise during training' methods, such as DropConnect, stochastic depth and DropPath.",
    ],
    limits: [
      "Dropout slows convergence; the paper notes training typically takes two to three times longer.",
      "It interacts awkwardly with batch normalisation, and in very large models trained on enormous datasets, where overfitting is less of a concern, it is often reduced or turned off entirely.",
    ],
    related: ["alexnet", "batchnorm", "transformer"],
  },
  {
    slug: "batchnorm",
    nickname: "Batch Normalization",
    title: "Batch Normalization: Accelerating Deep Network Training by Reducing Internal Covariate Shift",
    authors: "Sergey Ioffe, Christian Szegedy",
    org: "Google",
    year: 2015,
    venue: "ICML 2015",
    url: "https://arxiv.org/abs/1502.03167",
    category: "Training",
    tldr: "Normalise each layer's inputs to zero mean and unit variance within every mini-batch, and deep networks train dramatically faster with higher learning rates.",
    hook: [
      "Batch normalisation is a rare case of a technique that worked spectacularly well for reasons that turned out to be different from the ones in its title.",
      "It made very deep networks such as ResNet practical to train and inspired the layer normalisation found inside every Transformer.",
    ],
    problem: [
      "Training deep networks in 2015 required small learning rates and careful weight initialisation; otherwise activations would blow up or die out as signals passed through many layers.",
      "The authors argued that a key cause was **internal covariate shift**: as earlier layers update, the distribution of inputs to later layers keeps changing, so each layer has to keep re-adapting to a moving target. Their goal was to stabilise those distributions.",
    ],
    idea: [
      "For each feature in a layer, compute its mean and variance over the current mini-batch, then normalise the feature to zero mean and unit variance. That alone could limit what the layer can represent, so batch norm adds two learnable parameters per feature, a scale $\\gamma$ and a shift $\\beta$, which let the network undo the normalisation if that is useful.",
      "At inference time there is no batch to average over, so the layer uses running averages of the mean and variance collected during training. The whole operation is differentiable and slots in before (or after) each non-linearity.",
    ],
    steps: [
      { title: "Take a mini-batch", text: "Collect the pre-activation values of one feature across all examples in the batch." },
      { title: "Compute batch statistics", text: "Find the mean $\\mu_B$ and variance $\\sigma_B^2$ of that feature in this batch." },
      { title: "Normalise", text: "Subtract the mean and divide by the standard deviation (plus a small $\\epsilon$ for stability)." },
      { title: "Scale and shift", text: "Multiply by learnable $\\gamma$ and add learnable $\\beta$, so the network keeps full expressive power." },
      { title: "Switch to running averages for inference", text: "At test time, use population statistics accumulated during training so outputs do not depend on the batch." },
    ],
    equation: {
      tex: String.raw`\hat{x} = \frac{x - \mu_B}{\sqrt{\sigma_B^2 + \epsilon}}, \qquad y = \gamma\,\hat{x} + \beta`,
      caption: "Standardise each feature with the batch's own statistics, then let the network re-scale it with learned $\\gamma$ and $\\beta$.",
    },
    results: [
      "Applied to an Inception image classifier, batch normalisation matched the original model's accuracy in **14 times fewer training steps**, and allowed much higher learning rates with less need for dropout.",
      "An ensemble of batch-normalised networks reached a top-5 error of **4.9%** on ImageNet validation (4.8% on test), surpassing the reported accuracy of human raters on that benchmark at the time.",
    ],
    numbers: [
      { value: "14×", label: "fewer training steps (Inception)" },
      { value: "4.9%", label: "ImageNet top-5 validation error" },
      { value: "2", label: "learnable parameters per feature" },
    ],
    analogy: {
      text: "Before passing exam scores to the next teacher, each class is graded on a curve, so the next teacher always receives scores on a familiar scale regardless of how hard the exam was.",
      breaks: "The curve depends on who happens to be in the batch, so during training the same example can get a slightly different output depending on its batchmates. And the learnable $\\gamma$ and $\\beta$ can undo the curve completely if that helps the network.",
    },
    legacy: [
      "Batch norm became a standard component of convolutional networks, including ResNet, and enabled the very deep models of the late 2010s.",
      "It also sparked a family of normalisation layers: **LayerNorm** (normalise across features of one example, used in Transformers), GroupNorm and InstanceNorm (used in style transfer), and RMSNorm (used in many modern LLMs).",
      "Interestingly, Santurkar et al. (2018) showed batch norm does not really reduce internal covariate shift. Its benefit appears to come from making the loss landscape smoother, so gradients are more predictive and larger steps are safe.",
    ],
    limits: [
      "Performance depends on batch size: with small batches the statistics are noisy and accuracy drops.",
      "The difference between training (batch statistics) and inference (running averages) can cause subtle bugs, and the method fits awkwardly with recurrent networks and sequence models, which is why Transformers use layer normalisation instead.",
    ],
    related: ["resnet", "dropout", "adam"],
  },
  {
    slug: "dqn",
    nickname: "Deep Q-Network",
    title: "Human-level control through deep reinforcement learning",
    authors: "Volodymyr Mnih, Koray Kavukcuoglu, David Silver, Andrei A. Rusu, Joel Veness, Marc G. Bellemare, et al.",
    org: "DeepMind",
    year: 2015,
    venue: "Nature",
    url: "https://www.nature.com/articles/nature14236",
    category: "Reinforcement learning",
    tldr: "One network, learning only from screen pixels and the score, learned to play 49 different Atari games, reaching human-level play on many of them.",
    hook: [
      "Imagine handing a computer a joystick, showing it the screen and the score, and telling it nothing else: not the rules, not what the objects are, not even which game it is playing.",
      "DeepMind's DQN did exactly that across dozens of Atari games, using the same network and settings each time. An early 2013 version of this work helped convince Google to acquire DeepMind, and the 2015 Nature paper launched the field of deep reinforcement learning.",
    ],
    problem: [
      "Reinforcement learning (RL) is learning by trial and error: an agent acts, receives rewards and tries to maximise its total future reward. A classic algorithm, **Q-learning**, learns a function $Q(s, a)$: the expected future reward of taking action $a$ in state $s$.",
      "For raw video, the state is a grid of pixels, far too many possibilities for a lookup table. A neural network could approximate $Q$, but combining Q-learning with neural networks was known to be unstable: consecutive frames are highly correlated, and the network chases a target that moves every time it updates, so training often diverged.",
    ],
    idea: [
      "DQN uses a convolutional network that takes the last four game frames (downscaled to 84×84 greyscale) and outputs a Q-value for every joystick action. Two stabilising tricks made it work.",
      "**Experience replay** stores millions of past transitions (state, action, reward, next state) in a memory and trains on random samples from it. This breaks the correlation between consecutive frames and lets each experience be reused many times. A **target network**, a periodically updated copy of the Q-network, provides the learning targets, so the network is not chasing its own constantly shifting predictions.",
    ],
    steps: [
      { title: "Observe", text: "Stack the four most recent frames into one state, so the network can perceive motion." },
      { title: "Act", text: "Usually pick the action with the highest predicted Q-value; sometimes pick at random to explore (ε-greedy)." },
      { title: "Remember", text: "Store the transition and the reward (clipped to −1, 0 or +1 so one setting works for every game) in the replay memory." },
      { title: "Learn from random memories", text: "Sample a mini-batch of old transitions and push each prediction toward reward + discounted best future value, as estimated by the target network." },
      { title: "Refresh the target", text: "Every few thousand steps, copy the online network's weights into the target network." },
    ],
    equation: {
      tex: String.raw`L(\theta) = \mathbb{E}\Big[\big(r + \gamma \max_{a'} Q(s', a'; \theta^{-}) - Q(s, a; \theta)\big)^2\Big]`,
      caption: "The DQN loss: make the predicted value $Q(s,a)$ match the reward plus the discounted best value of the next state, computed with the frozen target network $\\theta^{-}$.",
    },
    results: [
      "Across **49 Atari 2600 games**, using one architecture and one set of hyperparameters, DQN outperformed previous reinforcement-learning methods on 43 games and reached more than 75% of a professional human games tester's score on more than half of them.",
      "In Breakout it famously discovered the strategy of digging a tunnel through the side of the wall so the ball would bounce around behind it, a tactic nobody programmed.",
    ],
    numbers: [
      { value: "49", label: "games, one network design" },
      { value: "84×84", label: "pixels per input frame" },
      { value: "50M", label: "frames of experience per game" },
    ],
    analogy: {
      text: "A player learns a game by playing it again and again, keeping a diary of moments and their outcomes, and rereading random pages of the diary to learn which moves paid off.",
      breaks: "DQN has no concept of objects, enemies or goals; it sees only pixels and a number. It needed about 50 million frames, roughly 38 days of non-stop play, per game, where a human gets the hang of most Atari games in minutes.",
    },
    legacy: [
      "DQN started the deep RL era. A wave of improvements followed (Double DQN, prioritised replay, dueling networks, combined in 'Rainbow'), along with policy-gradient methods such as A3C and PPO, the last of which later became central to training ChatGPT with human feedback.",
      "It also set the stage for AlphaGo the following year.",
    ],
    limits: [
      "It is extremely sample-inefficient, and it struggled badly on games with sparse rewards that require long-term planning and exploration, such as Montezuma's Revenge.",
      "Q-learning with a max operator tends to overestimate values, which Double DQN later corrected. And the agent learns one game at a time; skills do not transfer between games.",
    ],
    related: ["alphago", "instructgpt", "alexnet"],
  },
];
