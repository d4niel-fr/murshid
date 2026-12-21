# Murshid | Student manager

## Product contract

Give students their attention back. Start with the next piece of work, the original link, a short focus period and when the student can stop. A change of plans should take one sentence. A teacher should be able to avoid an unrealistic deadline without learning why a student is busy.

- Microsoft Teams owns publishing and submission. The teacher chooses the actual recipients there. A Murshid room helps scope a brief and compare dates. Copying a brief does not send anything.
- The student's time window, focus duration, study location, private commitments and personal task names belong to the student view. The agent adapts to saved preferences and actual progress. It is not a tutor. There is no compulsory interview.
- A teacher sees assigned classes. A supervisor assigns teachers, reviews school progress and follows up on requests. Neither receives the private calendar.
- Workload sharing, the daily check-in and the weekly race are separate choices. No sentiment inference. Status expires from staff views at midnight in the UAE. Competition reveals only the participant's rank and field size. No rewards or redemption.
- The demo starts empty. It is for sample information. Never use real pupil records in a browser shared between demo roles.

## Rehearsal using the website

1. In /demo/admin choose Set up a class. Provide a class name and a teacher alias. Include your demo student. For a one-person rehearsal leave the other aliases empty.
2. Switch to Student. In My rhythm choose a future window, a 30-minute focus period and opt into estimates. Choose Try a Teams notice and supply a 90-minute sample task due in two days. In school accounts these records come from Graph.
3. Open Ask Murshid. Type a commitment that overlaps the next session and press Send. Compare old and new times. Check that nothing changes until you select Apply plan. Undo, then repeat with a different commitment. Check that the original due date stays fixed. If time runs out, show the shortfall.
4. In Teacher, compare 30 and 90 minutes. Select a class, a team room or a student. Prepare a Teams brief. The original commitment and calendar hours must be absent. A missing estimate counts as unknown.
5. A student can request a check-in, finish work and open Teams to submit. The supervisor can review progress, record a review and reassign the class. A review is a record of a check, not evidence that support has been provided. Clear the browser demo after the rehearsal.

## Student day on localhost

Use [the student demo](http://localhost:3000/demo/student) with fictional work. Today, Week, the conversation and the approval card all use the same schedule. Times follow Gulf Standard Time. Work shows the original due date and lets the student change a study window independently. A window can start after a named commitment, move with that commitment or apply to one date only. Moving or cancelling an event updates its existing entry. Recent changes offers up to six undo actions in the current session where the original state can still be restored.

- For a late arrival, save the time away and review any extra study time separately. The planner proposes a one-evening change in 15-minute increments, at most one hour beyond the usual finish and no later than 21:00. An earlier deadline still applies. The student's normal hours return the next day.
- Pause focus to save whole minutes against the existing task, resume or discard. The active session is stored in the tab during the current day. Closing the tab can lose unsaved progress. Recording a session adds a five-minute break. The student can also enter time already worked from Work.
- If the deadline passes, the item stays open under Past due and the planner continues to look for time for upcoming deadlines. Completion is self-reported. Open Teams to check actual submission.
- The planner handles schedule lookups, edits and daily recaps locally in English and Arabic. For optional cloud help and voice typing, use **Unlock AI** on the development server. Minimize to keep the conversation available. Close chat or lock AI to clear its session. The private test code is separate from the upstream credential. Keep both out of source control. The local handler refuses requests on Vercel and outside development.
- A cloud request can include the typed message, the previous cloud exchange, dates, deadline minutes, remaining minutes and totals. The app excludes names of assignments and commitments, URLs, study location, and student and staff names from the automatic summary. Text the tester enters can still contain names. Use fictional details only. Voice clips are sent for transcription. Review and edit the transcript before sending a message.

## Panel design and interaction

The panel identity comes from Murshid’s own homepage. [Linear’s product refresh](https://linear.app/now/behind-the-latest-design-refresh) and the Apple Human Interface Guidelines for [sidebars](https://developer.apple.com/design/human-interface-guidelines/sidebars) and [keyboards](https://developer.apple.com/design/human-interface-guidelines/keyboards) informed navigation and focus. Use the [Impeccable design skill](https://github.com/pbakaus/impeccable) to check spacing, motion, legibility and product-specific details. Preserve the brand across mobile, desktop, all roles and both themes.

- Shared components and styles live in `packages/design/panels.tsx`, `panels.css` and `learning.tsx`. Use the lime Murshid compass, DM Sans for text, Space Mono for compact labels and times, IBM Plex Sans Arabic for Arabic, and [Lucide](https://lucide.dev/license) icons for actions. The admin canvas is sky blue with the school, the teacher canvas apricot with a desk, and the student canvas lilac with the mascot.
- Three original Blender scenes are in `apps/web/public/classroom`. Regenerate with `python scripts/art/desks.py` and `python scripts/art/desks.py --motion` using Python 3.11, bpy 4.5, NumPy and Pillow. Keep the stills as the default. Pointer entry or focus loads one 16-frame sheet on demand. Reduced motion uses the stills only.
- Keep the compact grouped sidebar, high-contrast current selection and tabular figures. The main workspace switches to bottom navigation on phones. The detailed staff portal uses a drawer for its longer menu.
- Admin starts with progress checks, prioritised support requests and class allocation. Teachers start with the earliest feasible date, a seven-day comparison and audience controls. Students start with the next focus block, their week and protected time. All three retain the role-specific actions and chat.
- Press Command or Control + K in a workspace to find a page, action or class. Use arrow keys, Home and End to move through enabled lists, and Enter to open the focused item. Date controls follow reading direction. Escape dismisses a dialog or chat. Keep native editing keys available inside inputs.
- Run `node scripts/check-panels.mjs http://localhost:3000` and repeat with `--webkit` against the running site. This optional browser check uses `playwright-core`, installed Chrome and the matching Playwright WebKit browser. It uses a clean browser context and blocks API writes. With no Playwright dependency in the app, an external install can be supplied through `NODE_PATH`.

## Implementation map

| Area | Code and boundary |
| --- | --- |
| Public site | apps/web/src/components/classroom/Landing.jsx, Ways.jsx, Pages.jsx. Use the existing Blender sprites, DM Sans, Space Mono, English and Arabic. |
| Workspace | apps/web/src/components/manager/Workspace.tsx, StudentBoard, StaffBoard, ManagerChat, Sandbox and workspace-kit. /demo/[role] uses a local sandbox. /workspace uses the signed-in account. |
| School and outside opportunities | packages/core/src/opportunities.ts, apps/api/src/schools/discovery.ts and the workspace Explore, ExploreDetails and SchoolEvents components. Students can review matches, protect time and export a CV. In-school registration requires confirmation. External sign-up stays with the organiser. |
| Planner | packages/core/src/compass.ts. Earliest deadlines first, rolling 31-day horizon, UAE civil time, 5-minute gaps between focus periods. Schedule is computed from inputs and refreshed on activity. |
| Staff estimates | Seven end-of-day alternatives, rounded down in 15-minute increments, capped at 180 minutes. Fit counts depend on declared hours, imported estimates and existing blocks. Earliest majority requires more than half of the whole target group. It is conservative and does not promise completion. |
| Service | apps/api/src/schools/compass.ts. Verified session, tenant and role derived on the server. Strict action schemas, transactional persistence, scoped responses. Local calendars and exports omit private events in shared files. |
| School data | apps/api/src/schools/microsoft-graph.ts. School consent, class roster and published assignments. Unknown audiences are skipped. Class access is allocated by the supervisor. Manual refresh plus [Supabase scheduled jobs](../supabase/jobs/README.md) at 11:00 UTC for Teams and 13:00 UTC for reminders. |
| Agent | The workspace uses student-intent.ts, calendar-questions.ts and day.ts for on-device answers. Proposals use the same validation as server writes. The private development route sends allowlisted workload summaries with optional cloud questions. Only a student action can save a change. |
| Completion | Students mark tasks complete. +5 personal XP, +10 Teams XP, one streak day per UAE date. Only Teams XP counts for the Monday-based weekly race. Completion is self-reported. |

## Release gates before a school pilot

1. **Infrastructure owner** confirms the production Vercel team and the correct database, reviews the migration history, backup and restore, access policies, residency, data retention and school approval. Keep real data out until these checks pass. The document store is a pilot architecture. Split by tenant and load-test before wider rollout.
2. **Authentication** configures NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, server SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, SUPABASE_JWT_ISSUER and STATE_BACKEND=supabase with the server-only state table. Set AUTH_MODE=jwt, PUBLIC_DEMO=off and SEED_DATA=false. Keep secrets out of client variables and source control. Verify signed-out denial, enrollment, guardian controls, role revocation, export, deletion and access logs.
3. **School IT** provisions a real school and supervisor, configures MS_CLIENT_ID, MS_CLIENT_SECRET, MS_STATE_SECRET, MS_CONSENT_REDIRECT_URI and the Supabase scheduler. CRON_SECRET is only for manual API calls. Use read-only Microsoft school permissions. Verify tenant binding and school consent, refresh, course removal, delayed and individual work, moved deadlines and correct deep links with approved test accounts. Monitor job failures and latency. Schedule more frequent refreshes only after checking platform limits.
4. **Privacy and safety** review school and guardian consent, processor terms, retention and deletion, incident reporting, and whether individual capacity should be subject to additional school policy. Use a verified contact domain. No student data in support tickets or model evaluation. Configure a fresh server-side provider credential and budget only after approval. Keep the test key local.
5. **Acceptance** run the core, API and web tests, Next production build and API bundle. Repeat the rehearsal in Chrome and WebKit and verify on a physical iPhone. Re-run with three separate signed-in accounts. Confirm staff JSON excludes events, precise hours, personal names of tasks and private locations. Verify no cross-school access, no duplicate completion credit and no legacy submission endpoint.
6. **Rollout** start with a consented small cohort. Track the time from a changed plan to the next action, unresolved conflicts, teacher adoption and false capacity predictions. Allow withdrawal. Roll back the release if records leak, completion totals drift or an integration delivers work to the wrong audience.

## Future work

Improve recurring school assignments, school timetable feeds, sync freshness and optional nudges. Test an intervention queue and richer longitudinal progress checks with counsellors. Keep weekly competition optional. Any tangible rewards require independent verification of completion, equitable access, abuse controls and school approval.
