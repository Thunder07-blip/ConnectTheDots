# ConnectTheDots AI

> **Don't start from the beginning. Start from what you already understand.**

ConnectTheDots AI is a personalized AI tutor for Machine Learning and Deep Learning. Instead of teaching from a fixed syllabus or taking self-reported knowledge at face value, it verifies what a learner truly understands, maps the missing prerequisites to a target topic (such as **Transformers**), and bridges each new idea to familiar concepts—explicitly naming where every analogy breaks down.

## Quick start

```bash
cp .env.example .env      # optional: add GEMINI_API_KEY for live lessons
npm run dev               # installs everything on first run, then opens http://localhost:3000
```

Requirements: Node 18.18+ and Python 3.10+ (or [uv](https://docs.astral.sh/uv/)). With no API key, the app runs fully on a deterministic offline generator.

| Command | What it does |
| --- | --- |
| `npm run dev` | FastAPI orchestrator (:8000) + Next.js app (:3000) with hot reload |
| `npm start` | Production build + serve |
| `npm run setup` | Install npm + Python dependencies only |
| `npm test` | Backend + graph-engine tests (pytest) and TypeScript type-check |

**Stack:** Next.js 16, React 19, Tailwind v4, shadcn/ui, Aceternity-style effects, motion, React Flow · FastAPI orchestrator (pipelines P0–P6, Gemini jobs J1–J8, model fallback chain, validators, retriever, SQLite learner store, per-request trace). See [orchestration.md](orchestration.md).

---

## Why ConnectTheDots AI?

- **Knowledge is fragmented:** Learners often know isolated ML terms (tokens, embeddings, vector spaces) without seeing how they connect to advanced architectures like self-attention.
- **Courses ignore what you know:** Fixed syllabi repeat mastered material and gloss over hidden prerequisite gaps.
- **Standard chatbots don't verify understanding:** General AI tutors accept what you claim to know, give one-off explanations, and don't maintain a verified model of your understanding.

### Core Design Principles

1. **Verified knowledge over self-report** — Short diagnostics separate claimed familiarity from demonstrated understanding.
2. **Graph decides prerequisites; AI decides explanation** — A structured concept graph determines *what* must be learned next, while the teaching layer adapts *how* it is explained.
3. **Connection bridges with explicit limits** — Every lesson connects the new concept to a verified known concept and states **where the connection stops** so analogies never mislead.
4. **Teach → Verify → Update** — Answering knowledge checks and teach-back questions updates the learner's concept map in real time.

---

## Architecture Overview

ConnectTheDots AI combines three cooperating layers:

| Layer | Role | In the Prototype |
| --- | --- | --- |
| **Learner Intelligence** | Tracks verified mastery (`Demonstrated`, `Understood`, `Emerging`, `Not introduced`) | Live state in `Demo.tsx` updated by knowledge checks |
| **Subject Intelligence** | Prerequisite concept graph defining the learning path | `CONCEPTS` & `PATH` (10 concepts, 7-step Transformers path) in `app/data.ts` |
| **Teaching Intelligence** | Bridges from known concepts at the learner's chosen depth (`Intuition` → `Research`) | Structured reply blocks (`connect`, `math`, `code`, `levels`, `check`, `profile`, `path`) |

### Six-Step Learning Loop

1. **Profile** — Learner shares their background, target goal, and preferred depth.
2. **Assess** — Short questions verify claimed knowledge and surface gaps (e.g., *Matrix multiplication* and *Softmax* flagged as `Emerging`).
3. **Map** — The learner profile is compared against the target concept's prerequisite graph.
4. **Plan** — Missing links become an ordered, personalized learning path.
5. **Teach** — Progressive lessons combine intuition, connection bridges, math notation, and PyTorch code.
6. **Evaluate** — Embedded knowledge checks and teach-back quizzes promote concepts to `Understood` or `Demonstrated`.

---

## Interactive Demo Walkthrough

Launch the app and click **See it in action** (or **Try the demo** in the top bar) to enter the interactive tutor:

1. **Profile & Path Generation:** Click the first prompt (*"I know tokens, embeddings, vector spaces and next-token prediction. Teach me Transformers."*) to see verified assessment results and a custom 7-step learning path.
2. **Connection Bridge Lesson:** Click **"Teach me self-attention from what I know"** to see how raw `Embeddings` and `Vector spaces` connect to `Self-attention`—along with **"Where the connection stops"** and an explanation depth tracker.
3. **Verify & Update Map:** Answer the **Knowledge check** question and watch **Self-attention** update to `Understood` in the left **My map** sidebar and advance the progress bar.
4. **Switch Modalities & Depth:** Explore **"Why does attention need Query, Key and Value?"**, **"Show the math"**, **"Show the PyTorch code"**, **"Why is softmax in my path?"**, **"Why multiple attention heads?"**, **"Put it all together: the Transformer block"**, or **"Quiz me"** (promotes Self-attention to `Demonstrated`).
5. **Direct Graph Navigation:** Click any concept on the left concept map to jump directly to its lesson.

---

## Planned Full-Stack Architecture

While this submission is a self-contained front-end demo, the full system is designed around:

- **AI & Grounding:** Gemini API, Google AI Studio, Search grounding
- **Backend & Data:** FastAPI, Cloud Run, Cloud Firestore, Firebase Auth
- **Frontend:** Next.js (App Router), React, TypeScript
- **MVP Scope:** A ~40-concept curated ML/DL graph covering Backpropagation, CNNs, and Transformers, evaluated in a 10–20 student pilot comparing personalized paths against generic LLM explanations.

---

## Tech Stack (Current Prototype)

- **Framework:** Next.js 14.2 (`app/` Router)
- **UI:** React 18, custom CSS with responsive layout & reduced-motion support
- **Language:** TypeScript 5.6
- **Typography:** `Bricolage Grotesque` & `IBM Plex Sans` via `next/font/google`

---

## Project Structure

```text
├── app/
│   ├── layout.tsx      # Root layout, metadata, and Google Fonts setup
│   ├── page.tsx        # Landing page (problem, 3-layer architecture, hero graph, demo transition)
│   ├── Demo.tsx        # Interactive tutor chat, knowledge checks, and live concept map sidebar
│   ├── data.ts         # Concept graph, Transformers path, scripted block responses, and router
│   └── globals.css     # Design tokens, responsive grid, chat & concept map styles
├── next.config.js      # Next.js configuration
├── tsconfig.json       # TypeScript configuration
└── package.json        # Project scripts and dependencies
```

---

## Getting Started

### Prerequisites

- **Node.js** 18+ and **npm**

### Run Locally

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

### Production Build

```bash
npm run build
npm start
```

---

## Deployment

Deploy in one click by importing this GitHub repository into **Vercel** (Next.js is auto-detected), or run:

```bash
npx vercel
```

---

## Backend orchestrator (new)

`backend/` is a FastAPI service implementing pipelines P1–P6 from `orchestration.md` on top of the graph engine (190 concepts). It runs **without an API key** using an offline fake LLM; set `GEMINI_API_KEY` to switch to Gemini (`GEMINI_FAST_MODEL` / `GEMINI_STRONG_MODEL` optional, `LLM_PROVIDER=fake|gemini|auto`).

```bash
pip install -r backend/requirements.txt
uvicorn backend.main:app --reload        # http://localhost:8000/health
python -m pytest -q backend graph_engine/files/test_graph_engine.py   # GRAPH_JSON=graph/graph.json for the engine tests
```

Endpoints: `POST /api/start`, `/api/diagnostic/answer`, `/api/lesson`, `/api/check`, `/api/followup`, `/api/persona`; `GET /api/plan/{id}`, `/api/why/{id}/{concept}`, `/api/resolve`.

### Running frontend + backend together

```bash
uvicorn backend.main:app --port 8000   # terminal 1
npm run dev                            # terminal 2 -> http://localhost:3000
```

Next.js proxies `/api/*` to `BACKEND_URL` (default `http://localhost:8000`). If `/api/health` answers, the demo switches to **live mode** (real path from the graph, diagnostics, lessons, checks, follow-ups, map updates); otherwise it falls back to the scripted demo.

### Using Gemini

Create `.env` in the repo root (gitignored) with `GEMINI_API_KEY=...`, then restart the backend. Never commit keys. Extra endpoint: `POST /api/teachback` (free-text answer graded by the Gemini grader job).
