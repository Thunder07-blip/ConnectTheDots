# ML & Deep Learning Knowledge Graph: Design Documentation

Purpose: explains how `graph.json` is built so an LLM or graph algorithm can reason about it **without loading the full graph**. Use this document as context; load the JSON only when you need node text (definitions) or the exact edges.

## 1. Overview

- **Content:** 190 ML/DL concepts, 478 typed relationships, 5 domains, 5 relation types, difficulty 1 to 5.
- **Use case:** an AI tutor that finds what a learner is missing for a target topic (prerequisite closure), orders it into a learning path, and explains the target by connecting to what the learner already knows.
- **Graph object:** `networkx.MultiDiGraph` (directed, multiple edges allowed between the same pair if the relation types differ).
- **File:** single `graph.json`, written with `node_link_data(G, edges="edges")`; load with `node_link_graph(data, edges="edges")`.
- **Source of truth:** `build_graph.py` (nodes and edge lists plus validation). Edit it and rerun to regenerate.

## 2. JSON structure

```json
{ "directed": true, "multigraph": true,
  "graph": { "name", "version", "relation_types", "relation_semantics", "node_fields", "difficulty_scale" },
  "nodes": [ { "id": "self_attention", "name": "Self-Attention", "domain": "Deep Learning Architectures",
               "difficulty": 3, "definition": "..." } ],
  "edges": [ { "source": "scaled_dot_product_attention", "target": "self_attention",
               "relation_type": "PREREQUISITE_OF", "key": "PREREQUISITE_OF" } ] }
```

**Node fields**

| field | type | meaning |
|---|---|---|
| `id` | string | unique snake_case slug; the key used by every edge |
| `name` | string | human-readable title |
| `domain` | enum | one of the 5 domains in section 5 |
| `difficulty` | int 1-5 | conceptual difficulty (1 beginner, 3 intermediate, 5 advanced) |
| `definition` | string | one-sentence plain definition |

Edges carry only `relation_type` (the `key` repeats it). There are no weights.

## 3. Relation types (direction matters)

| relation | edge `A -> B` means | count | counts as a prerequisite? |
|---|---|---|---|
| `PREREQUISITE_OF` | A must be understood before B | 332 | **Yes, the only relation used for learning order** |
| `PART_OF` | A is a component or family member of B | 23 | No (context only) |
| `EXTENDS` | A builds on or specializes B (B is the base) | 38 | No, but B is always a prerequisite ancestor of A |
| `ALTERNATIVE_TO` | A and B solve the same problem differently | 26 | No. Symmetric, stored once per pair (alphabetical order), so check both directions |
| `USED_IN` | A is a technique or tool used inside B | 59 | No (context only) |

Examples: `softmax PREREQUISITE_OF attention_mechanism`; `multi_head_attention PART_OF transformer_block`; `lstm EXTENDS rnn`; `lstm ALTERNATIVE_TO gru`; `softmax USED_IN scaled_dot_product_attention`.

## 4. Constraints the graph satisfies (guaranteed by `build_graph.py`)

- Node count is between 100 and 200; all node ids are unique; every node has exactly the 5 fields above.
- `domain` is one of the 5 allowed values; `difficulty` is an integer from 1 to 5.
- `relation_type` is one of the 5 allowed values. No self-loops. No duplicate (source, target, relation) triples.
- **The `PREREQUISITE_OF` subgraph is a DAG (no cycles)**, so a topological order always exists. `PART_OF` and `EXTENDS` are also acyclic.
- **For every `EXTENDS` edge A -> B, B is a prerequisite ancestor of A**, so learning the base first is always consistent.
- **Difficulty never drops by more than 1 along a prerequisite edge** (a prerequisite is at most 1 level harder than the topic that needs it).
- No isolated nodes; the whole graph is weakly connected.
- Prerequisite edges are intended to be **direct** dependencies, not full transitive closures. Use graph reachability to get indirect ones.

## 5. Graph statistics

- Difficulty distribution: level 1: 21, level 2: 48, level 3: 70, level 4: 41, level 5: 10.
- Average direct prerequisites per non-root topic: 1.8.
- **Root topics (no prerequisites, valid starting points):** `derivatives`, `probability_basics`, `supervised_learning`, `tokenization`, `unsupervised_learning`, `vectors`.
- Longest prerequisite chain (21 topics): `supervised_learning` -> `linear_regression` -> `logistic_regression` -> `neuron` -> `perceptron` -> `mlp` -> `embeddings` -> `encoder_decoder` -> `attention_mechanism` -> `query_key_value` -> `scaled_dot_product_attention` -> `self_attention` -> `multi_head_attention` -> `cross_attention` -> `transformer_architecture` -> `pretraining` -> `gpt` -> `llm` -> `prompt_engineering` -> `in_context_learning` -> `chain_of_thought`.
- Most foundational (most direct dependents): `mlp` (18), `supervised_learning` (13), `llm` (10), `dot_product` (9), `embeddings` (9), `vectors` (8), `cnn` (8), `matrices` (7).
- Deepest topics (most total prerequisite ancestors): `qlora` (60), `dpo` (59), `rlhf` (56), `multimodal_models` (56), `lora` (55).
- Terminal topics (nothing depends on them): 80.

## 6. Topics covered

Format: `id` (difficulty). Names and definitions are in the JSON.

### Core Machine Learning (54 topics)

Math foundations (linear algebra, calculus, probability, information theory) plus classical ML: regression, trees, ensembles, SVM, clustering, dimensionality reduction, evaluation.

`confusion_matrix` (1), `data_splitting` (1), `derivatives` (1), `dot_product` (1), `feature_scaling` (1), `knn` (1), `linear_regression` (1), `matrices` (1), `mse` (1), `one_hot_encoding` (1), `probability_basics` (1), `supervised_learning` (1), `unsupervised_learning` (1), `vectors` (1), `bayes_theorem` (2), `chain_rule` (2), `class_imbalance` (2), `cosine_similarity` (2), `cross_validation` (2), `decision_trees` (2), `dimensionality_reduction` (2), `ensemble_learning` (2), `expectation_variance` (2), `feature_engineering` (2), `gaussian_distribution` (2), `gradient` (2), `gradient_descent` (2), `hyperparameter_tuning` (2), `kmeans` (2), `l2_regularization` (2), `linear_algebra` (2), `logistic_regression` (2), `naive_bayes` (2), `overfitting` (2), `precision_recall_f1` (2), `regularization` (2), `bias_variance` (3), `boosting` (3), `dbscan` (3), `eigen` (3), `entropy` (3), `gmm` (3), `jacobian_hessian` (3), `kl_divergence` (3), `l1_regularization` (3), `mle` (3), `pca` (3), `random_forest` (3), `roc_auc` (3), `svd` (3), `svm` (3), `tsne` (3), `em_algorithm` (4), `kernel_trick` (4)

### Deep Learning Foundations (37 topics)

How neural networks learn: neurons, activations, loss, backpropagation, optimizers, normalization, regularization, initialization, embeddings.

`batch_size_epochs` (1), `neuron` (1), `perceptron` (1), `relu` (1), `sigmoid` (1), `tensors` (1), `activation_functions` (2), `data_augmentation` (2), `dropout` (2), `early_stopping` (2), `forward_propagation` (2), `gradient_clipping` (2), `leaky_relu` (2), `learning_rate` (2), `loss_functions` (2), `mlp` (2), `sgd` (2), `softmax` (2), `tanh` (2), `adam` (3), `adamw` (3), `automatic_differentiation` (3), `backpropagation` (3), `batch_normalization` (3), `cross_entropy_loss` (3), `embeddings` (3), `exploding_gradient` (3), `gelu` (3), `layer_normalization` (3), `lr_schedules` (3), `momentum` (3), `rmsprop` (3), `transfer_learning` (3), `universal_approximation` (3), `vanishing_gradient` (3), `weight_decay` (3), `weight_initialization` (3)

### Deep Learning Architectures (37 topics)

CNNs and vision models, recurrent models, generative models (autoencoder, VAE, GAN, diffusion), attention and the full Transformer, graph networks.

`convolution` (2), `padding_stride` (2), `pooling` (2), `attention_mechanism` (3), `autoencoder` (3), `bidirectional_rnn` (3), `bptt` (3), `causal_masking` (3), `cnn` (3), `encoder_decoder` (3), `ffn` (3), `gru` (3), `lstm` (3), `positional_encoding` (3), `query_key_value` (3), `receptive_field` (3), `residual_connections` (3), `resnet` (3), `rnn` (3), `scaled_dot_product_attention` (3), `self_attention` (3), `vgg` (3), `word2vec` (3), `cross_attention` (4), `depthwise_separable_conv` (4), `gan` (4), `gnn` (4), `multi_head_attention` (4), `object_detection` (4), `semantic_segmentation` (4), `transformer_architecture` (4), `transformer_block` (4), `unet` (4), `vae` (4), `vision_transformer` (4), `diffusion_models` (5), `latent_diffusion` (5)

### Modern AI and LLMs (48 topics)

Tokenization, language modeling, GPT/BERT/T5, fine-tuning and alignment (LoRA, RLHF, DPO), prompting, RAG, decoding, efficiency (quantization, KV cache, FlashAttention, MoE), evaluation.

`tokenization` (1), `bpe` (2), `context_window` (2), `decoding_strategies` (2), `hallucination` (2), `language_modeling` (2), `next_token_prediction` (2), `prompt_engineering` (2), `temperature` (2), `tf_idf` (2), `top_k_top_p` (2), `beam_search` (3), `chain_of_thought` (3), `fine_tuning` (3), `glove` (3), `in_context_learning` (3), `instruction_tuning` (3), `llm` (3), `llm_evaluation` (3), `mixed_precision` (3), `perplexity` (3), `pretraining` (3), `rag` (3), `vector_database` (3), `bert` (4), `clip` (4), `distributed_training` (4), `dpo` (4), `gpt` (4), `knowledge_distillation` (4), `kv_cache` (4), `llm_agents` (4), `lora` (4), `model_pruning` (4), `multimodal_models` (4), `peft` (4), `qlora` (4), `quantization` (4), `reward_model` (4), `rlhf` (4), `rmsnorm` (4), `rope` (4), `scaling_laws` (4), `t5` (4), `flash_attention` (5), `gqa` (5), `mixture_of_experts` (5), `speculative_decoding` (5)

### Research and Advanced Topics (14 topics)

Self-supervised and contrastive learning, reinforcement learning, interpretability, adversarial robustness, state space models, meta-learning, federated learning.

`q_learning` (3), `reinforcement_learning` (3), `self_supervised_learning` (3), `adversarial_examples` (4), `catastrophic_forgetting` (4), `contrastive_learning` (4), `dqn` (4), `federated_learning` (4), `interpretability` (4), `policy_gradient` (4), `mechanistic_interpretability` (5), `meta_learning` (5), `ppo` (5), `state_space_models` (5)

## 7. How to use it in the learning engine

```python
import json, networkx as nx
from networkx.readwrite import json_graph
G = json_graph.node_link_graph(json.load(open("graph.json")), edges="edges")
PG = nx.DiGraph([(u, v) for u, v, d in G.edges(data=True) if d['relation_type'] == 'PREREQUISITE_OF'])

def learning_path(target, known):
    needed = nx.ancestors(PG, target) | {target}          # prerequisite closure
    missing = needed - set(known)
    order = [n for n in nx.topological_sort(PG) if n in missing]  # valid teaching order
    return order
```

Guidance for the algorithm or LLM:
- **Compute paths from `PREREQUISITE_OF` only.** Never invent prerequisite relations; the LLM should personalize *how* a connection is explained, not *which* prerequisites exist.
- To **bridge** from known to target, look for the learner's known topics among the target's prerequisite ancestors, then use `USED_IN`, `EXTENDS` and `PART_OF` neighbors as analogy or explanation hooks (e.g. teach `lstm` via `rnn`, teach `adam` via `momentum` and `rmsprop`).
- Use `ALTERNATIVE_TO` for comparison lessons ("LSTM vs GRU"), and to avoid requiring both alternatives.
- Use `difficulty` to pick explanation depth and to choose among several valid next topics (prefer lower difficulty first).
- A topic with several prerequisites needs **each one verified**, since knowing one does not imply knowing the others.
- Domain labels are for UI grouping and filtering; they do not imply dependency. Math topics sit in Core Machine Learning.

## 8. Caveats and extension rules

- Prerequisite edges and difficulty values are curated judgments (a reasonable teaching order, not an absolute truth); have a subject expert review the advanced topics before treating them as authoritative.
- Coverage is broad but not exhaustive: it is a teaching spine, not a full taxonomy (e.g. no NLP task-specific models, no time-series, limited RL and graph learning).
- Definitions are one sentence by design; richer teaching content (intuition, math, code) belongs in a separate per-concept record keyed by `id`.
- Learner state (mastery per topic) is a separate graph layer keyed by the same `id`s; it is not stored in `graph.json`.
- To add a topic: append to `NODES` and its edges to the relation lists in `build_graph.py`, run it, and fix any validation error. Keep ids stable because other data references them.
- Keep the validation rules when extending: acyclic prerequisites, `EXTENDS` base is an ancestor, and no difficulty drop greater than 1.
