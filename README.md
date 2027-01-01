# Murshid

Murshid is a bilingual student agent built in Dubai by Daniel Davidson and Vardan (Sam) Kapur. It plans schoolwork around the rest of a student's day. A teacher can ask whether a deadline works for a class without seeing students' personal calendars.

## Try the championship demo

[Open Murshid](https://murshid-judges.vercel.app/) and choose either experience.

- **[Explore the demo](https://murshid-judges.vercel.app/demo)** introduces Sam, Ms Ali and all eight fictional students in 10B Physics. Choose **Play simulation** for an eight-step walkthrough or **Try it as Sam** to ask your own questions. No account is needed. Direct demo links also introduce the class first. Use **Guide** inside the chat to revisit the walkthrough.
- **[Create account](https://murshid-judges.vercel.app/signup)** or **[Log in](https://murshid-judges.vercel.app/login)** opens a personal planner with today’s Dubai date. New accounts start empty. Only approved events are kept across visits. Personal chats start blank, and demo roles and events never enter the account. See [personal planner](supabase/functions/personal-planner/README.md) for data limits, session handling and deployment.

[Dark theme with lime headphones](https://murshid-judges.vercel.app/judges?theme=dark&headphones=lime).

For dictation, tap the microphone and speak for up to 20 seconds. The checkmark sends the clip to OpenAI for transcription. The × discards it. Review or edit the text, then press Send. **Open tools** also accepts a short audio clip.

The simulation has its own practice week. The class, calendar and Teams notices are fictional. Use sample details only. **New chat** keeps previous chats during this visit. **Start over**, reloading or leaving the demo clears all sample conversations, charts and calendar changes.

1. In **Student**, choose **Plan my lab report**. Try “I have dinner from 6 to 7 pm tonight. Can we move my lab report after dinner?” Check the proposed times before adding anything to the calendar. You can also ask for a new task in your own words.
2. Choose **New chat** and **Chart my week**, then inspect the chart. The history panel keeps earlier conversations and charts. On narrow screens, open history with the clock.
3. In **Sharing**, turn on **Share workload estimate**. Sharing a broad reason and requesting a check-in are separate choices.
4. Switch to **Teacher**, choose **Check a deadline** and compare Tuesday and Thursday for 120 minutes of work. Open **Draft for Teams** to edit a draft. Nothing is posted.
5. Switch to **Admin** and open **Manage connectors** to review a student’s access. Return to Student to see the result. Try **College**, **Opportunities** or **Create**.

## What runs where

- The online chat calls GPT-6 Luna through `/api/judge` to interpret planning requests and follow-ups, answer questions or select a supported chart. The source line identifies model replies and local answers. The app calculates the chart values and validates proposed intervals against the sample week. Calendar changes need approval and can be undone. Navigation and some commands stay local. See [judges AI](supabase/functions/judges-ai/README.md) for the service configuration and data limits.
- The bilingual classifier, scheduler and approval controls run in the tab. The scheduler checks existing work, study hours, breaks and commitments. Only the app's validated actions can change the sample. Class checks can reuse an unchanged result for up to 60 seconds. The downloadable HTML stays offline.
- The signed-in workspace has separate student, teacher and administrator permissions. The API checks school and class membership before computing a response. Only the permitted estimate, optional broad reason and separate check-in status reach staff. The fit percentage describes the proposed task. It is rounded down to quarters and makes no prediction about effort or grades.
- A separately protected development route supports optional cloud planning. Shared safety rules run before planning and screen model output. No model or filter is infallible. See [pilot requirements](docs/MURSHID.md#release-gates-before-a-school-pilot) before connecting a school.
- [The full web app](https://murshid-beta.vercel.app/) includes the agent, an on-demand planner and the earlier study and school tools. The earlier specialist evaluation in [EVIDENCE.md](docs/EVIDENCE.md) covers a separate workflow.

## Reproduce the demo and measurements

After installing the workspace dependencies, run these commands from the repository root.

```bash
node scripts/build-judges.mjs
node design/personal-agent/verify.mjs
apps/web/node_modules/.bin/tsc --project design/personal-agent/tsconfig.json --noUnusedLocals --noUnusedParameters
apps/api/node_modules/.bin/tsx scripts/measure-judges.mts
pnpm typecheck
pnpm test
node --test supabase/functions/{manager-ai,judges-ai,personal-planner}/handler.test.mjs
pnpm build
```

The first command writes a self-contained `dist/Murshid-offline.html` and a hosted build in `dist/judges`. Use `node design/personal-agent/stage.mjs` to prepare a fresh deployment directory. It contains only the files listed in `dist/judges-assets.json`. The judges’ Vercel project is separate from the full web application at the repository root. The measurement script checks the results, warms up each action 30 times and measures 1,000 runs. On an Apple M4 with Node 26.9.0, median local compute times were 1.22 ms to replan and 1.05 ms to check eight sample students without a cache hit. These exclude network and rendering. They do not estimate performance in a live school.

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

## Additional study and school tools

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

**Proposed prices**

- **Single**: one student, AED 29 a month or AED 249 a year.
- **School**: AED 150–200 per student per year, arranged with the school. The API refuses a school purchase and points to the school contact.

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

## Review the judges’ app locally

Run `node scripts/build-judges.mjs` and `node scripts/preview-judges.mjs`. Open [the local app](http://127.0.0.1:4373). This server only listens on loopback and forwards online messages to the judges’ endpoint. Live requests use the shared demo allowance. Open `dist/Murshid-offline.html` for local planning without network access.

See the [chat and component studio](design/personal-agent/README.md) for the artwork, charts, motion examples and test instructions. To review the previous classroom interface separately, run `node scripts/build-judges-classic.mjs` and open `dist/classic/Murshid-offline.html`. The classic build leaves the current release files untouched.
