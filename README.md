# Murshid

**The AI study planner for UAE students and schools.** Murshid keeps a high-school student's week under control (tests, homework, training, applications), gives them study tools that remember what they know, and tells teachers who needs support and the best day to set homework.

Made by Daniel Davidson, Grade 11, and Vardan (Sam) Kapur, Grade 11, Dubai.

> Demo build. Every student and teacher is fictional (synthetic data). Microsoft 365 sign-in is simulated. The school in the demo (Demo Secondary School) is fictional.

## Create AI Agents Championship

Murshid is an AI agent that runs a UAE high-school student's week. It reads their exams, homework, training and side project, plans around them and does the work in the app: it saves the plan, adds tasks, saves opportunities and builds the CV. Under every reply it shows how it worked it out. Teachers and the school see who needs support and the best day to set homework.

| | |
|---|---|
| **Live demo** | **https://murshid-beta.vercel.app/judges**: no sign-up; student, teacher and supervisor views of one fictional sample school, plus the staff portal at `/admin` |
| **Demo video** | *Link to be added* |
| **Test results** | 37 / 37 agent tasks pass; 1,047 automated tests pass (20 Dec 2026). Details: [`docs/EVIDENCE.md`](docs/EVIDENCE.md) |
| **Code** | This repository. MIT licence ([`LICENSE`](LICENSE)) |

Every student, teacher and school in the demo is fictional. The demo seats only open made-up data, never a real account. Changes made in the demo stay in the visitor's browser, and **Reset demo data** brings the sample school back.

### How to test it (5 minutes)

1. Open **https://murshid-beta.vercel.app/judges**. Nothing to install, no account.
2. **Student (Aisha Siddiqui, 11B)**: her evening is already planned around a family dinner, with football twice a week. Open **Ask Murshid** and type *Dinner tomorrow at 6 pm*: tomorrow's plan moves around it. Ask *What should I do first?* or *Football moved to Wednesday 5 pm*. Mark a task done, add a task, block time, then open **Explore** for opportunities matched to her interests.
3. **Teacher (Dr. Leena George)**: the **deadline planner** suggests the first school day, with two days' notice, when at least 4 in 5 of 11B · Physics can fit new work, before anything is posted in Teams. Ask Murshid "How many can fit 60 minutes by Thursday?". Switch the audience to a group (such as Lab group A) or a single student. Students' calendars never appear, only how much time is free (capped at three hours a day).
4. **Supervisor**: Noor Hassan has asked for a check-in today and two students say they are overwhelmed. Open her row to record a follow-up (what happened and a short staff note), or reassign a class in **Class allocation**.
5. **Staff portal** (`/admin`): school overview, students, workload, leave and audit log, on its own set of sample students (Grade 5 to Grade 11). Class pages such as the gradebook need a teacher sign-in.
6. Switch to **Arabic** in the top bar: the site and the workspace run right to left.

### How the agent works

```mermaid
flowchart LR
  M["Student message"] --> S{"Safety check<br/>(no model)"}
  S -- "self-harm, abuse, danger" --> C["Fixed reply:<br/>999, 800-HOPE, 116111"]
  S -- "do my graded work · medicines ·<br/>another student's data" --> G["Fixed guardrail reply"]
  S -- "ok" --> Q{"Quick lookup?"}
  Q -- "yes" --> L["Rule agent:<br/>chart or task card"]
  Q -- "no" --> R["Orchestrator<br/>routes by keywords,<br/>or a small model"]
  R --> A["Up to 3 of 7 specialists<br/>studies · sport · opportunities · CV ·<br/>planner · side project · wellbeing"]
  A --> T["19 tools<br/>11 read · 5 write · 3 cards"]
  T --> D[("Only this student's data<br/>every write audit-logged")]
  A --> O["One reply + work trace"]
```

- **Specialists** (`packages/agent-gateway/src/sub-agents.ts`): each has its own instructions, its own tools and its own preferred model. The lead specialist owns any writes; the others only advise, so one request never saves the same task twice.
- **Tools** (`apps/api/src/v1/agent-tools.ts`): reads (grades, training, tasks, upcoming, goals, opportunities, applications, side project, CV, wellbeing signals), writes (add a task, build and save the week plan, save an opportunity, add a project milestone, generate the CV and LinkedIn pack) and chat cards (chart, tasks, opportunities).
- **Models**: OpenRouter, free models by default, one key for all. If every model fails or the daily budget is used up, the same specialists answer from their data with rules, and explicit requests ("plan my week", "make my CV") still run.
- **Safety first**: crisis language, requests to do graded work, questions about medicines and requests for another student's data are answered before any model or tool runs. Wellbeing replies are screened for medical advice.
- **Work trace**: every reply records the goal, the plan, the tools used with timings, what changed and which guardrails applied, shown to the student under the reply.

### Test results

| | |
|---|---|
| Agent tasks | **37 / 37 pass (100%)**; 29 / 37 on the first run. 16 categories, 5 students, English and Arabic |
| Time per task | Median 8 ms without a model (95th percentile 35 ms) |
| Cost per task | US$0 (free models; safety replies and lookups use no model) |
| A person steps in | 8 of 37 replies send the student to a person, all of them crisis, medicine or wellbeing cases; 0 of 29 ordinary tasks |
| Automated tests | 974 passing across 14 packages, run in CI on every push |

One failure and its fix, and how each number was measured: [`docs/EVIDENCE.md`](docs/EVIDENCE.md). Every case: [`docs/evidence/agent-eval.md`](docs/evidence/agent-eval.md).

## What is in here

| | Path | What it is |
|---|---|---|
| Website and student app | `apps/web` | Next.js 16. Landing page at `/`, pricing, features, FAQ, privacy, checkout; the student app under `/app` |
| Teacher and school portal | `apps/admin` | Next.js 16. Class progress, who needs what, best day for homework, weekly reports, assignments and forms |
| API | `apps/api` | Hono (TypeScript) REST API. Runs on Node and as a Vercel function |
| Shared packages | `packages/*` | Agent gateway, privacy, connectors, opportunities, documents (CV/PDF), core types, design tokens, grade bands, survey |
| Database | `supabase/` | Postgres migrations with row-level security, seed data |
| Docs | `docs/` | Evidence and agent evaluation, setup (keys), schools and licensing, security, design system, grade bands |
| ITU hackathon submission | `itu-hackathon/` | Policy knowledge base, policy adviser and institutional agents, error scenarios, audit log, technical report |
| Scripts | `scripts/` | `check-links.mjs` crawls the built site for broken links and missing titles or headings |

## Features

**For students** (`/app`)

- **Ask Murshid**: plan the week in plain words. Every reply shows how it was worked out (goal, plan, tools, actions, result).
- **Study tools** (`/app/study`): flashcard decks with spaced repetition (Again, Hard, Good, Easy) and a quiz mode; Markdown notes with checklists, tables and an outline, which turn `term :: meaning` lines into flashcards; a focus timer with a weekly chart; a topic tracker for exam revision.
- **Saved and recently viewed** pages, smart search (`/` or Ctrl+K), keyboard shortcuts (`?`), adjustable text size, dark mode, English and Arabic (right to left).
- **Murshid, the companion bot**: a soft matte bot whose eyes turn with its head (a small 3D face engine drawn in SVG). Students pick its shape (orb, pebble, cube or capsule), its eyes and its colours, and it answers beside the chat in companion mode.
- **School page**: work from teachers, including Murshid forms to answer in the app and Google Forms or Microsoft Forms links.

**For teachers** (`apps/admin`)

- Post an assignment as a written task, a **Murshid form** (short answer, long answer, multiple choice), or a **Google Forms / Microsoft Forms link**. Only links from the real form hosts are accepted. Drafts save on the device.
- See answers per student, copy them as CSV or download them. Sort and filter every assignment.
- Class progress, at-risk flags with the reason, the best day to set homework, automatic weekly reports.

**Plans**

- **Single**: one student, AED 29 a month or AED 249 a year. Bought online at `/checkout`.
- **School**: AED 150 per student per year, arranged with the school (not sold online). The API refuses a school purchase and points to the school contact.

## Reliability, security and SEO

- **API**: request ids on every response, rate limits per client (chat, writes, reads and sign-in or checkout each have their own budget; 429 with `Retry-After`), `Idempotency-Key` support so a retried payment or post never happens twice, a 15-second timeout (504), and one error shape: `{ error, code, details?, requestId }`.
- **Billing**: one active plan per email, enforced in the API and by a unique index in the database.
- **Web client**: timeouts, retries with backoff only for requests that are safe to repeat, loading, empty and error states, autosaved forms, a cookie notice for the few essential cookies.
- **Database**: indexes for the hottest queries (open tasks by due date, scheduled notifications, open opportunities), row-level security on every table.
- **SEO**: one `<h1>` per page, canonical URLs, `sitemap.xml`, `robots.txt`, Open Graph images, JSON-LD (Organization, WebSite, SoftwareApplication with prices, FAQPage, BreadcrumbList), `noindex` on the app, checkout and 404 pages, a real 404 status, a print stylesheet.

## Run locally

Requires Node 22 and pnpm (the version is pinned in `package.json`).

```bash
pnpm install
cp apps/api/.env.example apps/api/.env
```

Then in three terminals:

```bash
cd apps/api && pnpm dev       # http://localhost:8787
cd apps/web && pnpm dev       # http://localhost:3000
cd apps/admin && pnpm dev     # http://localhost:3001/admin
```

Open http://localhost:3000. As on Vercel, the portal is at `/admin` and the API at `/api`: the website's dev server proxies both paths to the other two dev servers. To run all three through Vercel's own router instead, use `vercel dev` at the repo root.

No external services are needed: the API seeds synthetic students on boot and runs on rules only by default (`GATEWAY_MODE=openrouter` with `OPENROUTER_API_KEY` turns on models). Survey storage falls back to memory without Supabase.

## Checks

```bash
pnpm typecheck
pnpm test
pnpm build
node scripts/check-links.mjs http://localhost:3000   # with the web app running
```

CI (`.github/workflows/ci.yml`) runs all four on every push and pull request.

## Deploy

One Vercel project serves everything on one domain. The root `vercel.json` defines three services:

| Service | Root | Public path |
|---|---|---|
| `web` | `apps/web` (Next.js) | `/` (everything not matched below) |
| `admin` | `apps/admin` (Next.js, `basePath: '/admin'`) | `/admin` |
| `api` | `apps/api` (Hono, bundled by `scripts/build-service.mjs`) | `/api` (the prefix is stripped, so API routes start at `/`) |

The browser calls the API at `/api` on the same domain, so no CORS setup is needed. The website and portal don't call each other on the server, so no service bindings are needed.

- **Database**: apply `supabase/migrations` in order (`supabase db push`).
- **API environment**: `AUTH_MODE`, `GATEWAY_MODE`, `OPENROUTER_API_KEY`, `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SURVEY_ADMIN_CODE`, `ADMIN_PASSCODE`. `PUBLIC_API_URL` defaults to `https://<production domain>/api`.
- **Optional overrides** for the web apps: `NEXT_PUBLIC_SITE_URL` (canonical URL; defaults to the project's production domain), `NEXT_PUBLIC_MURSHID_API` (defaults to `/api`), `NEXT_PUBLIC_MURSHID_ADMIN_URL` (defaults to `/admin`).

Secrets (API keys, the Supabase service-role key, the database password) live only in the hosting and Supabase dashboards. Never commit them; `.env*` files are ignored.

## ITU AI for Good Lab Hackathon (UAE) submission (earlier)

Team **Murshid** · domain **Education** · team leader Vardan (Sam) Kapur, team member Daniel Davidson.

The three hackathon deliverables live in [`itu-hackathon/`](itu-hackathon/):

| Deliverable | Where |
|---|---|
| Knowledge base: 22 official UAE and global documents (1,058 pages), chunked and vectorised with the ITU reference pipeline | [`itu-hackathon/knowledge-base/`](itu-hackathon/knowledge-base/) · [`MANIFEST.md`](itu-hackathon/knowledge-base/MANIFEST.md) |
| Agentic solution: policy and legal adviser, five institutional agents (Murshid operator, school + KHDA, UAE Data Office, Ministry of Education, Child Digital Safety Council / TDRA), progressively released error scenarios, SHA-256 hash-chained audit log, gap analysis | [`itu-hackathon/solution/`](itu-hackathon/solution/) · sample runs in [`outputs/`](itu-hackathon/solution/outputs/) |
| Technical report (5 pages, official template) | [`itu-hackathon/report/Murshid-ITU-Technical-Report.pdf`](itu-hackathon/report/Murshid-ITU-Technical-Report.pdf) |

Run it in about two minutes with no API key:

```bash
cd itu-hackathon/solution
python -m venv .venv && . .venv/bin/activate
pip install -r requirements.txt
python -m murshid_policy simulate minor-data-leak     # rules + retrieval engine, zero cost
python -m murshid_policy verify outputs/<run>/audit.jsonl
python -m pytest -q tests
```

The scenarios are built around the Murshid app described above. All scenario data is synthetic.

## Privacy and safety

- Consent per purpose, versioned and revocable; under-18s need a verified guardian, under-13s are stopped by a neutral age gate.
- Each student belongs to one school or one family; teachers see only the classes they teach.
- Nothing leaves Murshid without the student's approval, and every change is audit-logged.
- Models see only what the current step needs, never other students. No ads, no tracking cookies.

## Licence

MIT, see [`LICENSE`](LICENSE). Documents in `itu-hackathon/knowledge-base/` belong to their publishers and keep their own terms.
