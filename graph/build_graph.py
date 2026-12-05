import json
import networkx as nx
from networkx.readwrite import json_graph

M = "Core Machine Learning"
F = "Deep Learning Foundations"
A = "Deep Learning Architectures"
L = "Modern AI and LLMs"
R = "Research and Advanced Topics"

# (id, name, domain, difficulty 1-5, definition)
NODES = [
    # ---------------- Core Machine Learning (math + classical ML) ----------------
    ("vectors", "Vectors", M, 1, "An ordered list of numbers representing a point or direction in space; the basic container for ML inputs."),
    ("matrices", "Matrices and Matrix Multiplication", M, 1, "Rectangular grids of numbers; multiplying them applies linear transformations and is how neural layers process whole batches at once."),
    ("dot_product", "Dot Product", M, 1, "The sum of element-wise products of two vectors; it measures how aligned they are and is the core similarity operation in ML."),
    ("linear_algebra", "Linear Algebra", M, 2, "The mathematics of vectors, matrices and linear transformations that underlies almost every ML algorithm."),
    ("eigen", "Eigenvalues and Eigenvectors", M, 3, "Directions a matrix only stretches without rotating, with eigenvalues giving the stretch factor; the basis of PCA."),
    ("derivatives", "Derivatives and Partial Derivatives", M, 1, "The rate at which a function changes with respect to one variable while the others are held fixed."),
    ("gradient", "Gradient", M, 2, "The vector of all partial derivatives of a function; it points in the direction of steepest increase."),
    ("chain_rule", "Chain Rule", M, 2, "Rule for differentiating composed functions by multiplying local derivatives; the mathematical core of backpropagation."),
    ("probability_basics", "Probability Basics", M, 1, "Framework for quantifying uncertainty using events, probabilities, conditional probability and independence."),
    ("gaussian_distribution", "Gaussian (Normal) Distribution", M, 2, "Bell-shaped distribution fully described by its mean and variance; ubiquitous in noise models, initialization and generative models."),
    ("expectation_variance", "Expectation and Variance", M, 2, "The average value of a random variable and the average squared spread around it."),
    ("bayes_theorem", "Bayes' Theorem", M, 2, "Rule for updating the probability of a hypothesis after observing evidence: posterior is proportional to likelihood times prior."),
    ("mle", "Maximum Likelihood Estimation", M, 3, "Choosing model parameters that make the observed data most probable."),
    ("entropy", "Entropy", M, 3, "The average uncertainty (information content) of a probability distribution."),
    ("kl_divergence", "KL Divergence", M, 3, "An asymmetric measure of how much one probability distribution differs from a reference distribution."),
    ("cosine_similarity", "Cosine Similarity", M, 2, "Similarity of two vectors measured by the cosine of the angle between them, ignoring their lengths."),
    ("supervised_learning", "Supervised Learning", M, 1, "Learning a mapping from inputs to outputs using labeled examples."),
    ("unsupervised_learning", "Unsupervised Learning", M, 1, "Finding structure in data without labels, such as clusters or compact representations."),
    ("feature_scaling", "Feature Scaling", M, 1, "Rescaling input features (e.g. standardization or min-max) so they have comparable ranges and training behaves well."),
    ("one_hot_encoding", "One-Hot Encoding", M, 1, "Representing a categorical value as a vector with a single 1 and all other entries 0."),
    ("data_splitting", "Train/Validation/Test Split", M, 1, "Dividing data into sets for fitting, tuning and final unbiased evaluation of a model."),
    ("linear_regression", "Linear Regression", M, 1, "Predicting a continuous value as a weighted sum of input features plus a bias."),
    ("mse", "Mean Squared Error", M, 1, "A loss equal to the average squared difference between predictions and true values."),
    ("gradient_descent", "Gradient Descent", M, 2, "Iteratively updating parameters in the direction opposite to the loss gradient to minimize the loss."),
    ("logistic_regression", "Logistic Regression", M, 2, "A linear classifier that passes a weighted sum through a sigmoid to output a class probability."),
    ("overfitting", "Overfitting and Underfitting", M, 2, "Overfitting means memorizing training noise and generalizing poorly; underfitting means the model is too simple to capture the pattern."),
    ("bias_variance", "Bias-Variance Tradeoff", M, 3, "Decomposition of error into systematic error (bias) and sensitivity to training data (variance), which pull in opposite directions."),
    ("regularization", "Regularization", M, 2, "Techniques that constrain a model's complexity to reduce overfitting."),
    ("l2_regularization", "L2 Regularization (Ridge)", M, 2, "Adding the sum of squared weights to the loss so that weights are kept small."),
    ("cross_validation", "Cross-Validation", M, 2, "Estimating generalization by repeatedly training and validating on different folds of the data."),
    ("confusion_matrix", "Confusion Matrix", M, 1, "A table of true vs predicted classes showing true/false positives and negatives."),
    ("precision_recall_f1", "Precision, Recall and F1", M, 2, "Classification metrics: precision is correctness of positive predictions, recall is coverage of actual positives, F1 is their harmonic mean."),
    ("knn", "k-Nearest Neighbors", M, 1, "Predicting from the labels of the k closest training examples under a distance measure."),
    ("decision_trees", "Decision Trees", M, 2, "Models that split data with a sequence of feature-based questions, choosing splits that most reduce impurity."),
    ("ensemble_learning", "Ensemble Learning", M, 2, "Combining several models so that their joint prediction is more accurate and stable than any single one."),
    ("random_forest", "Random Forest", M, 3, "An ensemble of decision trees trained on random subsets of data and features whose predictions are averaged or voted."),
    ("boosting", "Boosting and Gradient Boosting", M, 3, "Building models sequentially, each one correcting the errors of the previous ensemble, often by fitting the loss gradient."),
    ("svm", "Support Vector Machine", M, 3, "A classifier that finds the decision boundary with the maximum margin between classes."),
    ("kmeans", "K-Means Clustering", M, 2, "Partitioning data into k clusters by alternating between assigning points to the nearest centroid and recomputing centroids."),
    ("dimensionality_reduction", "Dimensionality Reduction", M, 2, "Mapping high-dimensional data to fewer dimensions while preserving as much useful structure as possible."),
    ("pca", "Principal Component Analysis", M, 3, "Projecting data onto orthogonal directions of maximum variance, found from the eigenvectors of the covariance matrix."),

    # ---------------- Deep Learning Foundations ----------------
    ("tensors", "Tensors", F, 1, "Multi-dimensional arrays that generalize vectors and matrices; the basic data structure of deep learning frameworks."),
    ("neuron", "Artificial Neuron", F, 1, "A unit that computes a weighted sum of its inputs plus a bias and passes it through an activation function."),
    ("perceptron", "Perceptron", F, 1, "The earliest neuron model: a linear classifier with a step activation trained by the perceptron update rule."),
    ("mlp", "Multilayer Perceptron", F, 2, "A feed-forward network of fully connected layers of neurons with nonlinear activations."),
    ("activation_functions", "Activation Functions", F, 2, "Nonlinear functions applied to neuron outputs that let networks represent non-linear relationships."),
    ("sigmoid", "Sigmoid", F, 1, "An S-shaped activation that squashes any real number into the range (0, 1)."),
    ("relu", "ReLU", F, 1, "The activation max(0, x); cheap, non-saturating for positive inputs and the default in many networks."),
    ("gelu", "GELU", F, 3, "A smooth activation that weights inputs by the Gaussian CDF; common in Transformer models."),
    ("softmax", "Softmax", F, 2, "Converts a vector of scores into a probability distribution by exponentiating and normalizing."),
    ("forward_propagation", "Forward Propagation", F, 2, "Computing a network's output by passing inputs through each layer in order."),
    ("loss_functions", "Loss Functions", F, 2, "Functions that quantify how wrong a model's predictions are, giving a training objective to minimize."),
    ("cross_entropy_loss", "Cross-Entropy Loss", F, 3, "The loss for classification that penalizes low probability assigned to the true class; equals negative log-likelihood."),
    ("backpropagation", "Backpropagation", F, 3, "Efficiently computing the gradient of the loss for every weight by applying the chain rule backward through the network."),
    ("automatic_differentiation", "Automatic Differentiation", F, 3, "Software technique that records operations in a computational graph and derives exact gradients automatically."),
    ("vanishing_gradient", "Vanishing Gradient", F, 3, "Gradients shrinking toward zero as they propagate through many layers, stalling learning in early layers."),
    ("exploding_gradient", "Exploding Gradient", F, 3, "Gradients growing exponentially through layers or time steps, causing unstable weight updates."),
    ("gradient_clipping", "Gradient Clipping", F, 2, "Limiting the gradient norm or value before an update to keep training stable."),
    ("weight_initialization", "Weight Initialization", F, 3, "Choosing starting weights (e.g. Xavier or He schemes) so activations and gradients keep a healthy scale."),
    ("sgd", "Stochastic and Mini-Batch Gradient Descent", F, 2, "Gradient descent that estimates the gradient from a single example or small batch rather than the full dataset."),
    ("momentum", "Momentum", F, 3, "An optimizer technique that accumulates an exponentially decaying average of past gradients to smooth and speed updates."),
    ("rmsprop", "RMSprop", F, 3, "An optimizer that divides each update by a running average of recent squared gradients to adapt per-parameter step sizes."),
    ("adam", "Adam Optimizer", F, 3, "An optimizer combining momentum with RMSprop-style adaptive learning rates plus bias correction."),
    ("adamw", "AdamW", F, 3, "Adam with weight decay applied directly to the weights, decoupled from the gradient update."),
    ("learning_rate", "Learning Rate", F, 2, "The step size that scales each parameter update during training."),
    ("lr_schedules", "Learning Rate Schedules and Warmup", F, 3, "Changing the learning rate over training, for example linear warmup followed by decay."),
    ("batch_size_epochs", "Batches, Epochs and Iterations", F, 1, "A batch is a group of examples per update, an iteration is one update and an epoch is one full pass over the data."),
    ("batch_normalization", "Batch Normalization", F, 3, "Normalizing a layer's activations using batch statistics, then rescaling them with learned parameters, to stabilize training."),
    ("layer_normalization", "Layer Normalization", F, 3, "Normalizing the activations of each example across its features, independent of batch size."),
    ("dropout", "Dropout", F, 2, "Randomly zeroing a fraction of activations during training to reduce co-adaptation and overfitting."),
    ("early_stopping", "Early Stopping", F, 2, "Halting training when validation performance stops improving."),
    ("weight_decay", "Weight Decay", F, 3, "Shrinking weights by a small factor each update to discourage large weights."),
    ("data_augmentation", "Data Augmentation", F, 2, "Creating modified copies of training data (flips, crops, noise) to improve generalization."),
    ("transfer_learning", "Transfer Learning", F, 3, "Reusing a model trained on one task as the starting point for another task."),
    ("embeddings", "Embeddings", F, 3, "Learned dense vectors that represent discrete items such as words so that similar items lie close together."),

    # ---------------- Deep Learning Architectures ----------------
    ("convolution", "Convolution Operation", A, 2, "Sliding a small learned filter across an input and computing dot products to detect local patterns."),
    ("padding_stride", "Padding and Stride", A, 2, "Padding adds border values to an input and stride sets the filter's step size; both control the output size of convolutions."),
    ("pooling", "Pooling", A, 2, "Downsampling feature maps by summarizing local regions, for example with max or average."),
    ("cnn", "Convolutional Neural Network", A, 3, "A network built from convolution and pooling layers that exploits spatial structure in images."),
    ("residual_connections", "Residual (Skip) Connections", A, 3, "Adding a layer's input to its output so layers learn a residual and gradients flow through deep networks."),
    ("resnet", "ResNet", A, 3, "A deep CNN architecture built from residual blocks that made networks of 100+ layers trainable."),
    ("object_detection", "Object Detection", A, 4, "Locating and classifying multiple objects in an image, usually by predicting bounding boxes and labels."),
    ("vision_transformer", "Vision Transformer", A, 4, "A Transformer that splits an image into patches and processes them as a sequence of tokens."),
    ("rnn", "Recurrent Neural Network", A, 3, "A network that processes sequences step by step while carrying a hidden state forward."),
    ("bptt", "Backpropagation Through Time", A, 3, "Training recurrent networks by unrolling them across time steps and applying backpropagation."),
    ("lstm", "LSTM", A, 3, "A recurrent unit with a memory cell and input, forget and output gates that preserve information over long spans."),
    ("gru", "GRU", A, 3, "A simpler gated recurrent unit that uses update and reset gates and no separate memory cell."),
    ("encoder_decoder", "Encoder-Decoder Architecture", A, 3, "A design where an encoder compresses the input into a representation and a decoder generates the output from it."),
    ("attention_mechanism", "Attention Mechanism", A, 3, "A way for a model to weight different parts of its input by relevance when producing each output."),
    ("word2vec", "Word2Vec", A, 3, "A shallow model that learns word embeddings by predicting words from their context, or the reverse."),
    ("autoencoder", "Autoencoder", A, 3, "A network trained to reconstruct its input through a low-dimensional bottleneck, learning a compact representation."),
    ("vae", "Variational Autoencoder", A, 4, "An autoencoder that learns a probability distribution over latent codes, regularized with KL divergence, enabling generation."),
    ("gan", "Generative Adversarial Network", A, 4, "Two networks trained against each other: a generator makes fake samples and a discriminator tries to tell them from real data."),
    ("diffusion_models", "Diffusion Models", A, 5, "Generative models that learn to reverse a gradual noising process to turn random noise into data."),
    ("latent_diffusion", "Latent Diffusion", A, 5, "Running the diffusion process in the compressed latent space of an autoencoder for efficiency."),
    ("positional_encoding", "Positional Encoding", A, 3, "Information added to token embeddings so a Transformer knows the order of tokens."),
    ("query_key_value", "Query, Key and Value", A, 3, "Three learned projections of each token: queries ask, keys advertise, and values carry the content that gets combined."),
    ("scaled_dot_product_attention", "Scaled Dot-Product Attention", A, 3, "Computes softmax(QK^T / sqrt(d_k)) V: similarity scores between queries and keys weight a sum of values."),
    ("self_attention", "Self-Attention", A, 3, "Attention where queries, keys and values all come from the same sequence, letting each token gather context from every other token."),
    ("multi_head_attention", "Multi-Head Attention", A, 4, "Running several attention operations in parallel on different learned projections and concatenating the results."),
    ("causal_masking", "Causal Masking", A, 3, "Blocking attention to future positions so each token depends only on earlier tokens."),
    ("cross_attention", "Cross-Attention", A, 4, "Attention in which queries come from one sequence and keys and values come from another, such as encoder outputs."),
    ("ffn", "Position-wise Feed-Forward Network", A, 3, "A small MLP applied independently to each token position inside a Transformer block."),
    ("transformer_block", "Transformer Block", A, 4, "One layer of a Transformer: attention and feed-forward sublayers, each wrapped with residual connections and normalization."),
    ("transformer_architecture", "Transformer Architecture", A, 4, "A sequence model built from stacked attention-based blocks with positional information, replacing recurrence."),

    # ---------------- Modern AI and LLMs ----------------
    ("tokenization", "Tokenization", L, 1, "Splitting text into discrete units (tokens) that a model maps to integer IDs."),
    ("bpe", "Byte-Pair Encoding", L, 2, "A subword tokenization method that repeatedly merges the most frequent adjacent symbol pairs into new tokens."),
    ("language_modeling", "Language Modeling", L, 2, "Assigning probabilities to sequences of tokens by modeling how likely each token is given the others."),
    ("next_token_prediction", "Next-Token Prediction", L, 2, "Training a model to predict the next token given the preceding ones, the objective behind GPT-style models."),
    ("context_window", "Context Window", L, 2, "The maximum number of tokens a model can consider at once."),
    ("llm", "Large Language Models", L, 3, "Very large Transformer language models pretrained on huge text corpora that can follow and generate natural language."),
    ("bert", "BERT", L, 4, "An encoder-only Transformer pretrained with masked-token prediction to produce bidirectional text representations."),
    ("gpt", "GPT", L, 4, "A decoder-only Transformer trained to predict the next token autoregressively."),
    ("pretraining", "Pretraining", L, 3, "Training a model on large unlabeled data with a self-supervised objective before adapting it to specific tasks."),
    ("fine_tuning", "Fine-Tuning", L, 3, "Continuing training of a pretrained model on a smaller task-specific dataset."),
    ("instruction_tuning", "Instruction Tuning", L, 3, "Fine-tuning on instruction-response pairs so a model follows user directions."),
    ("rlhf", "RLHF", L, 4, "Aligning a model with human preferences by training a reward model on preference data and optimizing the model against it with reinforcement learning."),
    ("dpo", "Direct Preference Optimization", L, 4, "Aligning a model directly on preference pairs with a classification-style loss, without a separate reward model or RL loop."),
    ("peft", "Parameter-Efficient Fine-Tuning", L, 4, "Adapting a large model by training only a small number of added or selected parameters."),
    ("lora", "LoRA", L, 4, "A PEFT method that learns low-rank update matrices added to frozen pretrained weights."),
    ("prompt_engineering", "Prompt Engineering", L, 2, "Designing the input text given to an LLM to steer it toward the desired output."),
    ("in_context_learning", "In-Context Learning", L, 3, "A model picking up a task from examples placed in the prompt, without any weight updates."),
    ("chain_of_thought", "Chain-of-Thought Prompting", L, 3, "Prompting a model to write intermediate reasoning steps before its final answer."),
    ("decoding_strategies", "Decoding Strategies", L, 2, "Methods for choosing output tokens from a model's probabilities, such as greedy search and beam search."),
    ("temperature", "Temperature", L, 2, "A scaling factor on logits before softmax; higher values make sampling more random, lower values more deterministic."),
    ("top_k_top_p", "Top-k and Top-p Sampling", L, 2, "Sampling only from the k most likely tokens, or from the smallest set whose cumulative probability exceeds p."),
    ("rag", "Retrieval-Augmented Generation", L, 3, "Retrieving relevant documents and adding them to the prompt so the LLM answers using external knowledge."),
    ("vector_database", "Vector Database", L, 3, "A store that indexes embeddings for fast nearest-neighbor similarity search."),
    ("scaling_laws", "Scaling Laws", L, 4, "Empirical power-law relationships between model size, data, compute and loss."),
    ("quantization", "Quantization", L, 4, "Storing weights or activations in lower-precision numbers (e.g. 8-bit or 4-bit) to cut memory and speed up inference."),
    ("knowledge_distillation", "Knowledge Distillation", L, 4, "Training a smaller student model to imitate the output distribution of a larger teacher."),
    ("kv_cache", "KV Cache", L, 4, "Storing past tokens' keys and values during generation so they are not recomputed at every step."),
    ("flash_attention", "FlashAttention", L, 5, "An exact attention algorithm that tiles computation to reduce GPU memory reads and writes."),
    ("mixture_of_experts", "Mixture of Experts", L, 5, "Replacing a dense feed-forward layer with many expert networks, of which a router activates only a few per token."),
    ("rope", "Rotary Position Embedding", L, 4, "Encoding position by rotating query and key vectors by position-dependent angles so attention reflects relative distance."),
    ("llm_evaluation", "LLM Evaluation", L, 3, "Measuring model quality with metrics such as perplexity and benchmark or human evaluations."),
    ("hallucination", "Hallucination", L, 2, "A model generating fluent but false or unsupported content."),
    ("multimodal_models", "Multimodal Models", L, 4, "Models that process and relate multiple data types such as text and images."),
    ("llm_agents", "LLM Agents", L, 4, "Systems where an LLM plans, calls tools and observes results over multiple steps to complete a task."),

    # ---------------- Research and Advanced Topics ----------------
    ("self_supervised_learning", "Self-Supervised Learning", R, 3, "Learning from unlabeled data by creating the training signal from the data itself, such as masking and predicting parts."),
    ("contrastive_learning", "Contrastive Learning", R, 4, "Learning representations by pulling similar pairs together and pushing dissimilar pairs apart."),
    ("reinforcement_learning", "Reinforcement Learning", R, 3, "Learning to act by maximizing cumulative reward through trial-and-error interaction with an environment."),
    ("q_learning", "Q-Learning", R, 3, "A value-based RL method that learns the expected return of each action in each state."),
    ("policy_gradient", "Policy Gradient Methods", R, 4, "RL methods that directly optimize a parameterized policy by following the gradient of expected reward."),
    ("ppo", "Proximal Policy Optimization", R, 5, "A policy-gradient algorithm that limits each update with a clipped objective to keep the policy stable."),
    ("interpretability", "Interpretability", R, 4, "Methods for understanding why a model makes its predictions, such as saliency maps and feature attribution."),
    ("adversarial_examples", "Adversarial Examples", R, 4, "Inputs with small crafted perturbations that cause a model to make confident mistakes."),
    ("state_space_models", "State Space Models (Mamba)", R, 5, "Sequence models based on linear recurrences over a hidden state, offering linear-time alternatives to attention."),
]

P, PO, EX, AL, UI = "PREREQUISITE_OF", "PART_OF", "EXTENDS", "ALTERNATIVE_TO", "USED_IN"

# (source, target): source must be understood before target
PREREQ = [
    # math & classical ML
    ("vectors", "dot_product"), ("vectors", "matrices"), ("vectors", "linear_algebra"),
    ("matrices", "linear_algebra"), ("dot_product", "linear_algebra"),
    ("linear_algebra", "eigen"), ("derivatives", "gradient"), ("vectors", "gradient"),
    ("derivatives", "chain_rule"),
    ("probability_basics", "expectation_variance"), ("probability_basics", "gaussian_distribution"),
    ("expectation_variance", "gaussian_distribution"), ("probability_basics", "bayes_theorem"),
    ("probability_basics", "mle"), ("derivatives", "mle"),
    ("probability_basics", "entropy"), ("entropy", "kl_divergence"),
    ("dot_product", "cosine_similarity"),
    ("supervised_learning", "feature_scaling"), ("supervised_learning", "one_hot_encoding"),
    ("supervised_learning", "data_splitting"), ("supervised_learning", "linear_regression"),
    ("linear_regression", "mse"), ("gradient", "gradient_descent"), ("mse", "gradient_descent"),
    ("linear_regression", "logistic_regression"),
    ("supervised_learning", "overfitting"), ("data_splitting", "overfitting"),
    ("overfitting", "bias_variance"), ("expectation_variance", "bias_variance"),
    ("overfitting", "regularization"), ("regularization", "l2_regularization"),
    ("linear_regression", "l2_regularization"),
    ("data_splitting", "cross_validation"),
    ("supervised_learning", "confusion_matrix"), ("confusion_matrix", "precision_recall_f1"),
    ("supervised_learning", "knn"), ("vectors", "knn"),
    ("supervised_learning", "decision_trees"), ("entropy", "decision_trees"),
    ("decision_trees", "ensemble_learning"),
    ("decision_trees", "random_forest"), ("ensemble_learning", "random_forest"),
    ("decision_trees", "boosting"), ("ensemble_learning", "boosting"), ("gradient_descent", "boosting"),
    ("supervised_learning", "svm"), ("dot_product", "svm"),
    ("unsupervised_learning", "kmeans"), ("vectors", "kmeans"),
    ("unsupervised_learning", "dimensionality_reduction"), ("dimensionality_reduction", "pca"),
    ("eigen", "pca"), ("expectation_variance", "pca"),
    # DL foundations
    ("matrices", "tensors"),
    ("dot_product", "neuron"), ("logistic_regression", "neuron"),
    ("neuron", "perceptron"), ("perceptron", "mlp"), ("activation_functions", "mlp"), ("matrices", "mlp"),
    ("neuron", "activation_functions"), ("activation_functions", "sigmoid"),
    ("activation_functions", "relu"), ("relu", "gelu"), ("activation_functions", "softmax"),
    ("sigmoid", "softmax"),
    ("mlp", "forward_propagation"), ("activation_functions", "forward_propagation"),
    ("mse", "loss_functions"),
    ("loss_functions", "cross_entropy_loss"), ("entropy", "cross_entropy_loss"), ("mle", "cross_entropy_loss"),
    ("chain_rule", "backpropagation"), ("forward_propagation", "backpropagation"),
    ("loss_functions", "backpropagation"), ("gradient_descent", "backpropagation"),
    ("backpropagation", "automatic_differentiation"), ("tensors", "automatic_differentiation"),
    ("backpropagation", "vanishing_gradient"), ("sigmoid", "vanishing_gradient"),
    ("backpropagation", "exploding_gradient"), ("exploding_gradient", "gradient_clipping"),
    ("forward_propagation", "weight_initialization"), ("vanishing_gradient", "weight_initialization"),
    ("expectation_variance", "weight_initialization"),
    ("gradient_descent", "sgd"), ("batch_size_epochs", "sgd"), ("supervised_learning", "batch_size_epochs"),
    ("sgd", "momentum"), ("sgd", "rmsprop"), ("momentum", "adam"), ("rmsprop", "adam"),
    ("adam", "adamw"), ("weight_decay", "adamw"),
    ("gradient_descent", "learning_rate"), ("learning_rate", "lr_schedules"),
    ("mlp", "batch_normalization"), ("expectation_variance", "batch_normalization"),
    ("batch_normalization", "layer_normalization"),
    ("overfitting", "dropout"), ("mlp", "dropout"),
    ("overfitting", "early_stopping"), ("batch_size_epochs", "early_stopping"),
    ("l2_regularization", "weight_decay"), ("gradient_descent", "weight_decay"),
    ("overfitting", "data_augmentation"),
    ("mlp", "transfer_learning"), ("overfitting", "transfer_learning"),
    ("vectors", "embeddings"), ("cosine_similarity", "embeddings"),
    ("one_hot_encoding", "embeddings"), ("mlp", "embeddings"),
    # architectures
    ("dot_product", "convolution"), ("matrices", "convolution"),
    ("convolution", "padding_stride"), ("convolution", "pooling"),
    ("convolution", "cnn"), ("pooling", "cnn"), ("padding_stride", "cnn"), ("mlp", "cnn"),
    ("vanishing_gradient", "residual_connections"), ("mlp", "residual_connections"),
    ("cnn", "resnet"), ("residual_connections", "resnet"),
    ("cnn", "object_detection"),
    ("transformer_architecture", "vision_transformer"), ("cnn", "vision_transformer"),
    ("mlp", "rnn"), ("rnn", "bptt"), ("backpropagation", "bptt"),
    ("rnn", "lstm"), ("vanishing_gradient", "lstm"), ("lstm", "gru"),
    ("rnn", "encoder_decoder"), ("embeddings", "encoder_decoder"),
    ("encoder_decoder", "attention_mechanism"), ("softmax", "attention_mechanism"),
    ("dot_product", "attention_mechanism"),
    ("embeddings", "word2vec"), ("softmax", "word2vec"),
    ("mlp", "autoencoder"), ("dimensionality_reduction", "autoencoder"),
    ("autoencoder", "vae"), ("kl_divergence", "vae"), ("gaussian_distribution", "vae"),
    ("mlp", "gan"), ("cross_entropy_loss", "gan"),
    ("gaussian_distribution", "diffusion_models"), ("cnn", "diffusion_models"),
    ("diffusion_models", "latent_diffusion"), ("autoencoder", "latent_diffusion"),
    ("embeddings", "positional_encoding"),
    ("attention_mechanism", "query_key_value"), ("matrices", "query_key_value"),
    ("query_key_value", "scaled_dot_product_attention"), ("softmax", "scaled_dot_product_attention"),
    ("dot_product", "scaled_dot_product_attention"),
    ("scaled_dot_product_attention", "self_attention"), ("attention_mechanism", "self_attention"),
    ("self_attention", "causal_masking"), ("self_attention", "multi_head_attention"),
    ("multi_head_attention", "cross_attention"), ("encoder_decoder", "cross_attention"),
    ("mlp", "ffn"), ("relu", "ffn"),
    ("multi_head_attention", "transformer_block"), ("ffn", "transformer_block"),
    ("residual_connections", "transformer_block"), ("layer_normalization", "transformer_block"),
    ("transformer_block", "transformer_architecture"), ("positional_encoding", "transformer_architecture"),
    ("embeddings", "transformer_architecture"), ("causal_masking", "transformer_architecture"),
    ("cross_attention", "transformer_architecture"),
    # modern AI / LLMs
    ("tokenization", "bpe"), ("probability_basics", "language_modeling"), ("tokenization", "language_modeling"),
    ("language_modeling", "next_token_prediction"), ("softmax", "next_token_prediction"),
    ("tokenization", "context_window"), ("self_attention", "context_window"),
    ("unsupervised_learning", "self_supervised_learning"),
    ("transformer_architecture", "pretraining"), ("self_supervised_learning", "pretraining"),
    ("next_token_prediction", "pretraining"),
    ("transformer_architecture", "bert"), ("pretraining", "bert"),
    ("transformer_architecture", "gpt"), ("causal_masking", "gpt"),
    ("next_token_prediction", "gpt"), ("pretraining", "gpt"),
    ("gpt", "llm"), ("pretraining", "llm"), ("tokenization", "llm"),
    ("pretraining", "fine_tuning"), ("transfer_learning", "fine_tuning"),
    ("fine_tuning", "instruction_tuning"),
    ("instruction_tuning", "rlhf"), ("reinforcement_learning", "rlhf"),
    ("rlhf", "dpo"), ("kl_divergence", "dpo"),
    ("fine_tuning", "peft"), ("peft", "lora"), ("linear_algebra", "lora"),
    ("llm", "prompt_engineering"), ("llm", "in_context_learning"),
    ("prompt_engineering", "in_context_learning"), ("in_context_learning", "chain_of_thought"),
    ("next_token_prediction", "decoding_strategies"), ("softmax", "decoding_strategies"),
    ("softmax", "temperature"), ("decoding_strategies", "temperature"),
    ("decoding_strategies", "top_k_top_p"),
    ("embeddings", "vector_database"), ("cosine_similarity", "vector_database"),
    ("llm", "rag"), ("vector_database", "rag"), ("embeddings", "rag"),
    ("llm", "scaling_laws"), ("pretraining", "scaling_laws"),
    ("tensors", "quantization"), ("llm", "quantization"),
    ("kl_divergence", "knowledge_distillation"), ("transfer_learning", "knowledge_distillation"),
    ("causal_masking", "kv_cache"), ("query_key_value", "kv_cache"), ("gpt", "kv_cache"),
    ("scaled_dot_product_attention", "flash_attention"),
    ("ffn", "mixture_of_experts"), ("transformer_block", "mixture_of_experts"),
    ("positional_encoding", "rope"), ("query_key_value", "rope"), ("dot_product", "rope"),
    ("entropy", "llm_evaluation"), ("llm", "llm_evaluation"),
    ("llm", "hallucination"),
    ("vision_transformer", "multimodal_models"), ("llm", "multimodal_models"),
    ("llm", "llm_agents"), ("prompt_engineering", "llm_agents"),
    # research / advanced
    ("self_supervised_learning", "contrastive_learning"), ("cosine_similarity", "contrastive_learning"),
    ("embeddings", "contrastive_learning"),
    ("probability_basics", "reinforcement_learning"), ("expectation_variance", "reinforcement_learning"),
    ("reinforcement_learning", "q_learning"),
    ("reinforcement_learning", "policy_gradient"), ("gradient_descent", "policy_gradient"),
    ("mlp", "policy_gradient"), ("policy_gradient", "ppo"),
    ("mlp", "interpretability"),
    ("gradient", "adversarial_examples"), ("mlp", "adversarial_examples"),
    ("rnn", "state_space_models"), ("linear_algebra", "state_space_models"),
]

# (part, whole): component or family member of a larger system
PART = [
    ("neuron", "mlp"), ("activation_functions", "mlp"),
    ("convolution", "cnn"), ("pooling", "cnn"), ("padding_stride", "cnn"),
    ("residual_connections", "resnet"),
    ("decision_trees", "random_forest"),
    ("momentum", "adam"), ("rmsprop", "adam"), ("weight_decay", "adamw"),
    ("query_key_value", "self_attention"),
    ("scaled_dot_product_attention", "multi_head_attention"),
    ("multi_head_attention", "transformer_block"), ("ffn", "transformer_block"),
    ("residual_connections", "transformer_block"), ("layer_normalization", "transformer_block"),
    ("transformer_block", "transformer_architecture"), ("positional_encoding", "transformer_architecture"),
    ("vector_database", "rag"), ("lora", "peft"),
]

# (specialization, base): source builds on / is a variant of target
EXTENDS = [
    ("logistic_regression", "linear_regression"), ("l2_regularization", "regularization"),
    ("sgd", "gradient_descent"), ("momentum", "sgd"), ("adam", "rmsprop"), ("adamw", "adam"),
    ("lstm", "rnn"), ("resnet", "cnn"), ("vae", "autoencoder"),
    ("latent_diffusion", "diffusion_models"),
    ("self_attention", "attention_mechanism"), ("cross_attention", "attention_mechanism"),
    ("multi_head_attention", "self_attention"),
    ("vision_transformer", "transformer_architecture"), ("bert", "transformer_architecture"),
    ("gpt", "transformer_architecture"),
    ("mixture_of_experts", "ffn"), ("rope", "positional_encoding"),
    ("instruction_tuning", "fine_tuning"), ("peft", "fine_tuning"), ("rlhf", "instruction_tuning"),
    ("chain_of_thought", "in_context_learning"),
    ("contrastive_learning", "self_supervised_learning"), ("ppo", "policy_gradient"),
    ("layer_normalization", "batch_normalization"),
]

# symmetric: stored once, one directed edge per pair
ALT = [
    ("lstm", "gru"), ("rnn", "transformer_architecture"), ("batch_normalization", "layer_normalization"),
    ("sigmoid", "relu"), ("rlhf", "dpo"), ("vae", "gan"), ("gan", "diffusion_models"),
    ("rag", "fine_tuning"), ("random_forest", "boosting"), ("pca", "autoencoder"),
    ("sgd", "adam"), ("state_space_models", "transformer_architecture"), ("bert", "gpt"),
    ("cnn", "vision_transformer"), ("quantization", "knowledge_distillation"),
]

# (tool/technique, where it is used)
USED = [
    ("softmax", "scaled_dot_product_attention"), ("softmax", "next_token_prediction"),
    ("dot_product", "scaled_dot_product_attention"), ("dot_product", "cosine_similarity"),
    ("dot_product", "neuron"), ("matrices", "forward_propagation"),
    ("chain_rule", "backpropagation"), ("backpropagation", "bptt"),
    ("gradient_descent", "linear_regression"), ("gradient_descent", "logistic_regression"),
    ("mse", "linear_regression"), ("sigmoid", "logistic_regression"), ("sigmoid", "lstm"),
    ("cross_entropy_loss", "logistic_regression"), ("cross_entropy_loss", "next_token_prediction"),
    ("mle", "logistic_regression"),
    ("kl_divergence", "vae"), ("kl_divergence", "dpo"), ("kl_divergence", "knowledge_distillation"),
    ("entropy", "decision_trees"), ("eigen", "pca"),
    ("cosine_similarity", "vector_database"), ("cosine_similarity", "contrastive_learning"),
    ("embeddings", "rag"), ("embeddings", "transformer_architecture"),
    ("relu", "ffn"), ("gelu", "ffn"),
    ("gaussian_distribution", "vae"), ("gaussian_distribution", "diffusion_models"),
    ("gaussian_distribution", "weight_initialization"),
    ("adamw", "pretraining"), ("lr_schedules", "pretraining"),
    ("data_augmentation", "cnn"), ("dropout", "mlp"),
    ("transfer_learning", "fine_tuning"),
    ("ppo", "rlhf"), ("reinforcement_learning", "rlhf"),
    ("rag", "llm_agents"), ("prompt_engineering", "llm_agents"),
    ("bpe", "gpt"), ("kv_cache", "gpt"), ("flash_attention", "gpt"),
    ("gradient", "adversarial_examples"), ("gradient_clipping", "rnn"),
    ("weight_initialization", "mlp"), ("automatic_differentiation", "backpropagation"),
    ("cross_validation", "bias_variance"), ("data_splitting", "cross_validation"),
]

# ---------------- Expansion batch (v1.1) ----------------
NODES += [
    # Core ML
    ("svd", "Singular Value Decomposition", M, 3, "Factorization of any matrix into rotations and a diagonal scaling; used for dimensionality reduction and low-rank approximation."),
    ("hyperparameter_tuning", "Hyperparameter Tuning", M, 2, "Searching for the best settings that are not learned during training, such as learning rate or tree depth, using validation performance."),
    ("roc_auc", "ROC Curve and AUC", M, 3, "A curve of true-positive rate against false-positive rate across thresholds; the area under it summarizes ranking quality."),
    ("jacobian_hessian", "Jacobian and Hessian", M, 3, "The Jacobian is the matrix of first derivatives of a vector-valued function; the Hessian is the matrix of second derivatives describing curvature."),
    ("gmm", "Gaussian Mixture Models", M, 3, "A soft clustering model that represents data as a weighted mix of Gaussian distributions."),
    ("em_algorithm", "Expectation-Maximization", M, 4, "An iterative method for fitting models with hidden variables by alternating between estimating them and re-maximizing the likelihood."),
    ("tsne", "t-SNE", M, 3, "A nonlinear method that embeds high-dimensional data in 2D or 3D so that nearby points stay nearby, mainly for visualization."),
    ("naive_bayes", "Naive Bayes", M, 2, "A probabilistic classifier that applies Bayes' theorem while assuming features are independent given the class."),
    ("kernel_trick", "Kernel Trick", M, 4, "Computing similarity in an implicit high-dimensional feature space using a kernel function, so linear methods can learn nonlinear boundaries."),
    ("l1_regularization", "L1 Regularization (Lasso)", M, 3, "Adding the sum of absolute weights to the loss, which pushes many weights exactly to zero and yields sparse models."),
    ("class_imbalance", "Class Imbalance", M, 2, "A dataset where some classes are far rarer than others, which makes plain accuracy misleading."),
    ("dbscan", "DBSCAN", M, 3, "A density-based clustering method that groups closely packed points and labels isolated points as noise."),
    ("feature_engineering", "Feature Engineering", M, 2, "Creating or transforming input variables so that they expose useful patterns to a model."),
    # DL foundations
    ("tanh", "Tanh", F, 2, "An S-shaped activation that maps inputs to the range (-1, 1) and is zero-centered."),
    ("leaky_relu", "Leaky ReLU", F, 2, "A ReLU variant that keeps a small slope for negative inputs so neurons do not die."),
    ("universal_approximation", "Universal Approximation Theorem", F, 3, "A network with one hidden layer and a nonlinear activation can approximate any continuous function on a bounded domain given enough units."),
    # Architectures
    ("vgg", "VGG", A, 3, "A CNN architecture built from stacks of small 3x3 convolutions that showed depth improves image recognition."),
    ("semantic_segmentation", "Semantic Segmentation", A, 4, "Classifying every pixel of an image into a category."),
    ("unet", "U-Net", A, 4, "An encoder-decoder CNN with skip connections between matching resolutions, widely used for segmentation and diffusion denoising."),
    ("receptive_field", "Receptive Field", A, 3, "The region of the input that can influence one neuron's activation; it grows with depth in a CNN."),
    ("depthwise_separable_conv", "Depthwise Separable Convolution", A, 4, "Splitting a convolution into a per-channel spatial filter and a 1x1 channel mixer to greatly reduce computation."),
    ("bidirectional_rnn", "Bidirectional RNN", A, 3, "Running one recurrent network forward and another backward over a sequence so each step sees both past and future context."),
    ("gnn", "Graph Neural Network", A, 4, "A network that updates each node's representation by aggregating messages from its neighbors in a graph."),
    # Modern AI / LLMs
    ("tf_idf", "TF-IDF", L, 2, "A text weighting that scores a word higher when it is frequent in a document but rare across the corpus."),
    ("t5", "T5", L, 4, "An encoder-decoder Transformer that casts every NLP task as text-to-text."),
    ("beam_search", "Beam Search", L, 3, "A decoding method that keeps the k most probable partial sequences at each step instead of just one."),
    ("qlora", "QLoRA", L, 4, "LoRA fine-tuning on top of a base model quantized to 4 bits, greatly reducing memory use."),
    ("rmsnorm", "RMSNorm", L, 4, "A simplified layer normalization that rescales activations by their root mean square without subtracting the mean."),
    ("gqa", "Multi-Query and Grouped-Query Attention", L, 5, "Attention variants where several query heads share the same key and value heads, shrinking the KV cache."),
    ("mixed_precision", "Mixed-Precision Training", L, 3, "Training with 16-bit numbers for most operations while keeping critical values in 32-bit, to save memory and time."),
    ("distributed_training", "Distributed Training", L, 4, "Splitting training across many devices using data, model or pipeline parallelism."),
    ("clip", "CLIP", L, 4, "A model trained contrastively on image-text pairs so that images and their captions share an embedding space."),
    ("reward_model", "Reward Model", L, 4, "A model trained on human preference comparisons to score how good a response is."),
    ("model_pruning", "Model Pruning", L, 4, "Removing weights, neurons or heads that contribute little, to make a model smaller or faster."),
    ("perplexity", "Perplexity", L, 3, "The exponential of a language model's average negative log-likelihood per token; lower means the model is less surprised by the text."),
    ("speculative_decoding", "Speculative Decoding", L, 5, "A small draft model proposes several tokens that the large model verifies in one pass, speeding up generation without changing the output distribution."),
    ("glove", "GloVe", L, 3, "A word embedding method trained on global word co-occurrence counts."),
    # Research
    ("dqn", "Deep Q-Network", R, 4, "Q-learning with a neural network estimating action values, stabilized by experience replay and a target network."),
    ("meta_learning", "Meta-Learning", R, 5, "Learning how to learn: training across many tasks so a model adapts quickly to new ones from few examples."),
    ("catastrophic_forgetting", "Catastrophic Forgetting", R, 4, "A network losing previously learned abilities when trained on new data or tasks."),
    ("mechanistic_interpretability", "Mechanistic Interpretability", R, 5, "Reverse-engineering the circuits and features inside a network to explain how it computes its outputs."),
    ("federated_learning", "Federated Learning", R, 4, "Training a shared model across many devices that keep their data local, exchanging only model updates."),
]

PREREQ += [
    ("linear_algebra", "svd"), ("eigen", "svd"),
    ("cross_validation", "hyperparameter_tuning"), ("data_splitting", "hyperparameter_tuning"),
    ("precision_recall_f1", "roc_auc"), ("confusion_matrix", "roc_auc"),
    ("gradient", "jacobian_hessian"), ("matrices", "jacobian_hessian"),
    ("kmeans", "gmm"), ("gaussian_distribution", "gmm"),
    ("mle", "em_algorithm"), ("gmm", "em_algorithm"),
    ("dimensionality_reduction", "tsne"), ("kl_divergence", "tsne"),
    ("supervised_learning", "naive_bayes"), ("bayes_theorem", "naive_bayes"),
    ("svm", "kernel_trick"), ("dot_product", "kernel_trick"),
    ("regularization", "l1_regularization"),
    ("precision_recall_f1", "class_imbalance"), ("supervised_learning", "class_imbalance"),
    ("unsupervised_learning", "dbscan"), ("vectors", "dbscan"),
    ("supervised_learning", "feature_engineering"),
    ("activation_functions", "tanh"), ("relu", "leaky_relu"),
    ("mlp", "universal_approximation"), ("activation_functions", "universal_approximation"),
    ("cnn", "vgg"), ("cnn", "semantic_segmentation"),
    ("semantic_segmentation", "unet"), ("cnn", "unet"),
    ("convolution", "receptive_field"), ("pooling", "receptive_field"),
    ("convolution", "depthwise_separable_conv"), ("cnn", "depthwise_separable_conv"),
    ("rnn", "bidirectional_rnn"), ("mlp", "gnn"), ("matrices", "gnn"),
    ("tokenization", "tf_idf"),
    ("transformer_architecture", "t5"), ("pretraining", "t5"), ("encoder_decoder", "t5"),
    ("decoding_strategies", "beam_search"),
    ("lora", "qlora"), ("quantization", "qlora"),
    ("layer_normalization", "rmsnorm"),
    ("multi_head_attention", "gqa"), ("kv_cache", "gqa"),
    ("tensors", "mixed_precision"), ("backpropagation", "mixed_precision"),
    ("sgd", "distributed_training"), ("backpropagation", "distributed_training"),
    ("contrastive_learning", "clip"), ("embeddings", "clip"), ("transformer_architecture", "clip"),
    ("instruction_tuning", "reward_model"), ("loss_functions", "reward_model"), ("reward_model", "rlhf"),
    ("mlp", "model_pruning"),
    ("language_modeling", "perplexity"), ("entropy", "perplexity"), ("perplexity", "llm_evaluation"),
    ("llm", "speculative_decoding"), ("kv_cache", "speculative_decoding"),
    ("decoding_strategies", "speculative_decoding"),
    ("embeddings", "glove"),
    ("q_learning", "dqn"), ("mlp", "dqn"),
    ("transfer_learning", "meta_learning"), ("gradient_descent", "meta_learning"),
    ("fine_tuning", "catastrophic_forgetting"),
    ("interpretability", "mechanistic_interpretability"),
    ("transformer_architecture", "mechanistic_interpretability"),
    ("sgd", "federated_learning"), ("distributed_training", "federated_learning"),
]

PART += [("beam_search", "decoding_strategies"), ("reward_model", "rlhf"), ("kernel_trick", "svm")]

EXTENDS += [
    ("gmm", "kmeans"), ("l1_regularization", "regularization"), ("leaky_relu", "relu"),
    ("depthwise_separable_conv", "convolution"), ("bidirectional_rnn", "rnn"), ("vgg", "cnn"),
    ("t5", "transformer_architecture"), ("qlora", "lora"), ("rmsnorm", "layer_normalization"),
    ("gqa", "multi_head_attention"), ("dqn", "q_learning"),
    ("mechanistic_interpretability", "interpretability"), ("speculative_decoding", "decoding_strategies"),
]

ALT += [
    ("l1_regularization", "l2_regularization"), ("dbscan", "kmeans"), ("tanh", "sigmoid"),
    ("glove", "word2vec"), ("pca", "tsne"), ("beam_search", "top_k_top_p"),
    ("embeddings", "tf_idf"), ("model_pruning", "quantization"),
    ("model_pruning", "knowledge_distillation"), ("naive_bayes", "logistic_regression"),
    ("dqn", "policy_gradient"),
]

USED += [
    ("svd", "pca"), ("svd", "lora"), ("em_algorithm", "gmm"), ("unet", "diffusion_models"),
    ("clip", "multimodal_models"), ("mixed_precision", "pretraining"),
    ("distributed_training", "pretraining"), ("perplexity", "llm_evaluation"),
    ("tanh", "lstm"), ("tanh", "rnn"), ("jacobian_hessian", "backpropagation"),
]

DOMAINS = {M, F, A, L, R}
RELS = {P, PO, EX, AL, UI}


def build():
    G = nx.MultiDiGraph(
        name="ML and Deep Learning Knowledge Graph",
        version="1.1",
        relation_types=sorted(RELS),
        relation_semantics={
            P: "source must be understood before target",
            PO: "source is a component or member of target",
            EX: "source builds on or is a specialization of target",
            AL: "symmetric: source and target solve the same problem differently (stored once per pair)",
            UI: "source is a technique or tool used inside target",
        },
        node_fields=["id", "name", "domain", "definition", "difficulty"],
        difficulty_scale="1 (beginner) to 5 (advanced)",
    )
    for nid, name, dom, diff, definition in NODES:
        assert nid not in G, f"duplicate node {nid}"
        G.add_node(nid, name=name, domain=dom, definition=definition, difficulty=diff)

    def add(u, v, rel):
        assert u in G and v in G, f"unknown node in {u}->{v}"
        assert u != v, f"self loop {u}"
        if G.has_edge(u, v, key=rel):
            return False
        G.add_edge(u, v, key=rel, relation_type=rel)
        return True

    for u, v in PREREQ:
        add(u, v, P)  # repeated pair silently ignored
    for u, v in PART:
        add(u, v, PO)
    for u, v in EXTENDS:
        add(u, v, EX)
    for u, v in USED:
        add(u, v, UI)
    for u, v in ALT:
        a, b = sorted((u, v))
        assert not G.has_edge(b, a, key=AL), f"alt both directions {u},{v}"
        add(a, b, AL)
    return G


def validate(G):
    errs, warns = [], []
    n = G.number_of_nodes()
    if not (100 <= n <= 200):
        errs.append(f"node count {n} outside 100-200")
    for nid, d in G.nodes(data=True):
        if set(d) != {"name", "domain", "definition", "difficulty"}:
            errs.append(f"bad fields on {nid}: {set(d)}")
        if d["domain"] not in DOMAINS:
            errs.append(f"bad domain {nid}")
        if not (isinstance(d["difficulty"], int) and 1 <= d["difficulty"] <= 5):
            errs.append(f"bad difficulty {nid}")
        if not d["definition"].strip() or not d["name"].strip():
            errs.append(f"empty text {nid}")
    for u, v, k, d in G.edges(keys=True, data=True):
        if d.get("relation_type") not in RELS or k != d["relation_type"]:
            errs.append(f"bad relation {u}->{v}")
    PG = nx.DiGraph([(u, v) for u, v, d in G.edges(data=True) if d["relation_type"] == P])
    if not nx.is_directed_acyclic_graph(PG):
        errs.append("prerequisite cycle: " + str(nx.find_cycle(PG)))
    for rel in (PO, EX):
        sub = nx.DiGraph([(u, v) for u, v, d in G.edges(data=True) if d["relation_type"] == rel])
        if not nx.is_directed_acyclic_graph(sub):
            errs.append(f"{rel} cycle")
    # EXTENDS(a,b) => b must be a prerequisite ancestor of a
    for u, v, d in G.edges(data=True):
        if d["relation_type"] == EX and not (v in PG and u in PG and nx.has_path(PG, v, u)):
            warns.append(f"EXTENDS {u}->{v}: base not in prerequisite ancestry")
    # difficulty monotonic along prerequisites
    for u, v in PG.edges():
        if G.nodes[u]["difficulty"] - G.nodes[v]["difficulty"] > 1:
            errs.append(f"difficulty inversion: {u}({G.nodes[u]['difficulty']}) -> {v}({G.nodes[v]['difficulty']})")
    iso = [x for x in G if G.degree(x) == 0]
    if iso:
        errs.append(f"isolated nodes {iso}")
    if not nx.is_weakly_connected(G):
        errs.append("graph not weakly connected")
    # every non-root has at least one prerequisite, roots listed
    roots = [x for x in G if PG.in_degree(x) == 0] if len(PG) else []
    noprereq = [x for x in G if x not in PG or PG.in_degree(x) == 0]
    return errs, warns, noprereq, PG


if __name__ == "__main__":
    G = build()
    errs, warns, roots, PG = validate(G)
    print("nodes", G.number_of_nodes(), "edges", G.number_of_edges())
    from collections import Counter
    print(Counter(d["relation_type"] for _, _, d in G.edges(data=True)))
    print(Counter(d["domain"] for _, d in G.nodes(data=True)))
    print("ERRORS", errs)
    print("WARNINGS", warns)
    print("ROOTS", roots)
    if not errs:
        data = json_graph.node_link_data(G, edges="edges")
        with open("/mnt/user-data/outputs/graph.json", "w") as f:
            json.dump(data, f, indent=2, ensure_ascii=False)
        print("written")
