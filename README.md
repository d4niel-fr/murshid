# Murshid

Murshid is a bilingual student agent built in Dubai by Daniel Davidson and Vardan (Sam) Kapur. It plans schoolwork around the rest of a student's day. A teacher can ask whether a deadline works for a class without seeing students' personal calendars.

## Try the championship demo

**[Open the live demo](https://murshid-judges.vercel.app/)** or [open it with the guide](https://murshid-judges.vercel.app/?guide=1). The school, the people and the Teams notice are fictional. Nothing needs a login. Use sample details only. Refresh to reset the week. Files that you download stay on your device.

1. **Student.** Murshid has already spotted a lab report due on Wednesday at 9 am. Choose **Plan my report**, **Family dinner**, then **Apply plan**. Work moves from 6 pm to 7 pm. Inspect **Calendar** to see three half-hour sessions and two short breaks. The due date stays put.
2. **Sharing.** Enable **Share workload estimate**. A broad reason and a check-in are separate choices. Turning sharing off clears permission to give a reason.
3. **Teacher.** In 10B Physics, keep the proposed workload at 120 minutes and choose **Check Tuesday**. Five of eight have room. **See replies** gives a rounded estimate for each person who opted in. **Why not Alex?** gives a permitted category. **Check Thursday** finds seven with room. One estimate remains private. Without Sam's consent the counts are four and six, with two private.
4. **Draft Teams brief** creates an editable file. Nothing is published. Try the other class or withdraw Sam's estimate and check again.
5. **Admin.** In **Manage connectors**, choose a student and change access to Teams, school calendar or saved email notices. Return to Student to see the effect. School credentials remain with the administrator.
6. **Create.** Try a college shortlist, competition checklist or a CV from the student's own experience. Verify dates and eligibility at the linked sources. A request to complete assessed work should return planning help instead.

## What runs where

- In the hosted judges demo, **Plan my report**, **Family dinner**, class checks and open planning questions call GPT-6 Luna through `/api/judge`. Ask the admin how to enable Teams for a student. For free-form student messages the model can suggest a new task, a protected commitment, a new study time, or an edit to a personal event. The local scheduler checks the proposed change. Review the times and choose **Apply plan** to save it in this tab. The model name appears above a live answer. If the service is unavailable or the limit is reached, the app identifies the local fallback. Use fictional messages only. See [judges AI](supabase/functions/judges-ai/README.md) for data handling and setup.
- The bilingual classifier, scheduler and approval controls run in the tab. The scheduler checks existing work, study hours, breaks and commitments. Only the app's validated actions can change the sample. Class checks can reuse an unchanged result for up to 60 seconds. The downloadable HTML stays offline.
- The signed-in workspace has separate student, teacher and administrator permissions. The API checks school and class membership before computing a response. Only the permitted estimate, optional broad reason and separate check-in status reach staff. The fit percentage describes the proposed task. It is rounded down to quarters and makes no prediction about effort or grades.
- A separately protected development route supports optional cloud planning. Shared safety rules run before planning and screen model output. No model or filter is infallible. See [pilot requirements](docs/MURSHID.md#release-gates-before-a-school-pilot) before connecting a school.
- [The full web app](https://murshid-beta.vercel.app/) includes the agent, an on-demand planner and the earlier study and school tools. The earlier specialist evaluation in [EVIDENCE.md](docs/EVIDENCE.md) covers a separate workflow.

## Reproduce the demo and measurements

After installing the workspace dependencies, run these commands from the repository root.

```bash
node scripts/build-judges.mjs
apps/api/node_modules/.bin/tsx scripts/measure-judges.mts
pnpm typecheck
pnpm test
node --test supabase/functions/{manager-ai,judges-ai}/handler.test.mjs
pnpm build
```

The first command writes a self-contained `dist/Murshid-offline.html` and a hosted build in `dist/judges`. Publish only the files listed in `dist/judges-assets.json`. The measurement script checks the results, warms up each action 30 times and measures 1,000 runs. On an Apple M4 with Node 26.9.0, median local compute times were 1.22 ms to replan and 1.05 ms to check eight sample students without a cache hit. These exclude network and rendering. They do not estimate performance in a live school.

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

## Agent redesign preview

This branch is for design review. The public judges URL is independent of this preview. Run `node scripts/build-judges.mjs` and then `node scripts/preview-judges.mjs`. Open [the preview](http://127.0.0.1:4373). The loopback server serves the build allowlist and forwards hosted chat requests to the existing judges endpoint. It needs no private keys. Use fictional details. Messages share the public demo’s usage limit. Open `dist/Murshid-offline.html` to try the local fallback without network access.

The student view includes the week, a summary of local checks, a pending request indicator and an editable calendar preview. Open Today to see upcoming events or expand the elapsed portion of the day. The teacher checks availability and the admin can review the fictional connectors. The activity history displays completed checks and request states. It never shows private model reasoning.

[Particle Agent](https://21st.dev/@movin/components/particle-agent) and [Process Stepper](https://21st.dev/@floodesign/components/process-stepper-line-art) informed the interaction design. The implementation uses Murshid’s SVG companion, CSS and a new illustrated Dubai backdrop. No component source was imported.
