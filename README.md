# AI infrastructure learning platform

A personal learning platform for becoming a solid intermediate AI infrastructure engineer, specialised in LLM systems, backend infrastructure and distributed execution. One user, no accounts, no backend, no cost.

**Live:** https://sid13sst.github.io/ai-infra-learning-platform/

## What is here

- **24-week curriculum** with 95 topics across 9 modules, weighted the way the plan specifies (Python 20%, concurrency and distributed systems 20%, LLM infrastructure 20%, OS/networking/databases 15%, backend 12%, AI fundamentals 10%, cloud and production 10%, DSA and interviews 5%, Go as a secondary language).
- **Prerequisites wired per topic.** A topic unlocks when its foundations reach practicing level, so the order is visible instead of assumed.
- **Generated day-by-day schedule** from a start date you control: four blocks per study day (concept, build, test, revision), a weekly deliverable, and a dated deadline per topic. Start date, study days, hours per day, weekly target, a whole-plan shift and per-topic delays are all editable.
- **Teaching engine:** objectives, explanation, worked examples, real use cases, common mistakes, coding and debugging exercises with reference solutions, conceptual and interview questions, and a final assessment per topic.
- **Active recall:** MCQ, multiple-select, predict-the-output, find-the-bug, explain, scenario, trade-off and short-code questions. Answers are checked, the explanation and the misconception are shown, hints come before solutions, wrong answers are tracked, and difficulty adapts to recent accuracy.
- **Mastery model with six levels**, granted by evidence: quiz practice, an 80% assessment, a practical task, a self-explanation check, scenario questions, and survived revisions. The evidence list is shown on every topic.
- **Spaced repetition** at 1, 3, 7, 16, 35 and 60 day intervals, with a revision queue and a list of questions answered wrong.
- **Projects tracker** for the five projects, with milestones, deliverables, engineering review questions and a decisions note.
- **Interview preparation** with a question bank per category and timed mocks (three questions, per-question timer, self-score), plus history.
- **Dashboard and analytics:** today's plan, completion, mastery distribution by module, quiz accuracy per topic, weekly logged minutes, deadline status, revision backlog, interview practice volume.
- **Help assistant** pinned at the bottom, grounded only in this platform's own content. Bring your own Gemini or Sarvam key, or use local search with no key at all.

## Content status, stated honestly

- **Weeks 1 and 2 (11 topics) are written in full**: Python objects and mutability, containers, functions and decorators, iterators and generators, context managers and exceptions, typing and Pydantic, modules and project layout, pytest, debugging and profiling, packaging and virtual environments, memory and GC. Each has a complete lesson, exercises with reference solutions, and a question bank.
- **Weeks 3 to 24 (84 topics) are structure only.** Objectives, prerequisites, module, planned dates, deadlines and the reference sources exist. The lesson body says plainly that it is being written. Nothing is presented as taught material before it ships.
- Every quiz answer was checked against the sources listed on the question. Where a claim could not be grounded, the question was left out rather than guessed.

## Sources

Every lesson and every question carries its sources: official documentation first (Python docs and PEPs, PostgreSQL, FastAPI, asyncio, Redis, Docker, Kubernetes, OpenTelemetry, vLLM, LiteLLM, the actual repositories), plus a primary reference where the concept needs one. Each source shows the date the link was last checked.

## Data and privacy

Progress, answers, scores, deadlines and settings live in `localStorage` under one key, with export and import as JSON so nothing is trapped. There is no backend and no analytics. If you set an assistant key it stays in this browser's local storage, is never committed and is never bundled; the export file includes it, so strip it before sharing an export.

## Run it locally

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # production build into dist/
```

Deployment is a GitHub Actions workflow (`.github/workflows/deploy.yml`) that builds and publishes to GitHub Pages on every push to `main`.

## Structure

```
src/
  data/       curriculum, lessons (weeks 1-2), question bank, projects, interview bank
  store/      state and persistence, mastery model, schedule generation, selectors
  pages/      dashboard, curriculum, topic, revision, projects, interview, analytics, settings
  components/ quiz engine, help assistant, shared UI
  ai/         retrieval over the platform content, provider adapters
```
