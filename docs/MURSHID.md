# Murshid | Student agent

## Product contract

Give students their attention back. Start with the next piece of work, the original link, a short focus period and when the student can stop. A change of plans should take one sentence. A teacher should be able to avoid an unrealistic deadline without learning why a student is busy.

- Microsoft Teams owns publishing and submission. The teacher chooses the actual recipients there. A Murshid room helps scope a brief and compare dates. Copying a brief does not send anything.
- The student's time window, focus duration, study location, private commitments and personal task names belong to the student view. The agent adapts to saved preferences and actual progress. It is not a tutor. There is no compulsory interview.
- A teacher sees assigned classes. A supervisor assigns teachers, reviews school progress and follows up on requests. Neither receives the private calendar.
- Workload sharing, the daily check-in and the weekly race are separate choices. No sentiment inference. Status expires from staff views at midnight in the UAE. Competition reveals only the participant's rank and field size. No rewards or redemption.
- The classroom rehearsal starts empty. The [judging demo](https://murshid-judges.vercel.app/) starts with a fictional week and a pending lab report. In both, use sample data only.
- Teachers receive a rounded estimate, no estimate or a separately permitted broad reason. A reason must explain a constraint that actually changes the result. An estimate is the share of the proposed assignment that fits, rounded down to a quarter. Unknown stays distinct from zero.
- Admins can assign school sources by student. School email means a student-selected saved notice with a preview of the subject. Murshid does not sign the student in as an admin or scan a mailbox.

## Rehearsal using the website

For the seeded judge scenario, follow the [role sequence](../README.md#try-the-championship-demo). For an empty rehearsal, use the school demo routes. Open the dashboard for detailed tools.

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

### Plan around classes and other calendars

- Open **Week → Calendars**. Saved school lessons appear for students enrolled in those classes. In the demo, create a class as Supervisor, include your student and save lessons under **Teacher → Class timetable**. In a connected school, the planner uses the school's saved timetable on refresh. The next-class button opens the right day and focuses that lesson.
- Choose **Busy time**, **Classes** or **Tasks**. Read an iCalendar file, paste an export or use the CSV template. Private commitments show the source name by default. Classes show their titles. Review the added, changed and removed rows, overlapping commitments, displaced study blocks and any deadlines at risk before saving. Overlaps consume time only once. Class and calendar entries are read-only. Change them at the source.
- Files are snapshots. Replace a file to update it. The development server on port 3000 also accepts private HTTPS and webcal calendar links. Use only test calendars you are allowed to access. A link can grant access to the full calendar. It is sent in the body of a request to the local reader and kept in that student's tab session. Pause forgets the link and keeps the reviewed dates. Clearing the demo and signing out clear the corresponding links in this tab.
- Optional link checks run about every 15 minutes while the planner is visible. Check manually with **Refresh**. Approve updates after reviewing them. A failed check leaves the last accepted plan intact. **Disconnect** releases that source's events and untouched work. Work with progress and completed items stay personal. A stable provider ID keeps progress on a reconnect.
- Each import covers nine weeks in Gulf time. The limits are 2 MB, eight sources, 600 calendar blocks or 150 assignments per source and 300 total personal tasks including repeat dates. Event imports ignore free and cancelled events. All-day events are optional. Timetable CSV supports daily, weekday, weekly and alternating weeks. Use an iCalendar export for exclusions and exceptions.
- For tasks, an iCalendar event start or VTODO due date supplies the deadline. A VTODO start sets the earliest study time. Use explicit dates in project CSV, including Todoist-style exports. With both Date and Deadline, Date sets the earliest start. A separate Start column works with the task template. Date-only deadlines use 20:00 GST. Missing estimates default to 30 minutes. Keep a stable ID for renamed tasks. A provider's updated deadline never silently removes a student-selected study window. Review conflicts in Today after saving.
- In **Work**, change the priority of one assignment or deadline. ASAP, High, Medium and Low can move flexible work while preserving the work time each deadline would get under deadline order. The preview explains when a higher priority would cost another assignment time. Use **Recent changes** to undo a priority edit. For a new series, choose a first deadline, repeat pattern and end date within a year. Review dates before adding. Skip one occurrence or end future unstarted dates. Completed work and time already recorded stay in the history.
- Today shows the next lesson and flags the nearest open assignment within two hours of its due time. These are in-app reminders. The local demo has no background notification service. It never writes back to an external calendar, task service or Teams.

## Agent workspace

The main view is a single conversation. Students can open Today, Create, Calendar, Files and topic channels. Teachers can switch class channels. Admins can assign access from Connectors. Detailed boards open on demand. The guided tour has a separate action for each section.

- `apps/web/src/components/agent` owns navigation, the companion, the student conversation, document creation, staff checks and source controls. The agent uses Inter, Newsreader and IBM Plex Sans Arabic. Keep font licences with the public assets. The companion tracks activity and supports reduced motion.
- `apps/web/src/components/judges` owns the fictional school, the simulated notice and role switching. The class check cache belongs only to that immutable campus snapshot. A changed week starts a fresh check. The signed-in endpoint verifies the session and returns uncached data.
- `apps/web/src/components/guide` owns the role tour. `classroom/DayPreview.jsx` shows the same scheduling example on the website. The Blender scene sources remain in `scripts/art/desks.py`.
- Keyboard navigation supports Command or Control + K for search. Escape dismisses a dialog. Check mobile, dark and light themes, reduced motion, and Arabic reading direction when editing the surface.

## Implementation map

| Area | Code and boundary |
| --- | --- |
| Public site | apps/web/src/components/classroom/Landing.jsx, Ways.jsx, Pages.jsx. Keep the interactive day preview and original Blender scenes in English and Arabic. |
| Workspace | apps/web/src/components/manager/Workspace.tsx, StudentBoard, StaffBoard, ManagerChat, Sandbox and workspace-kit. /demo/[role] uses a local sandbox. /workspace uses the signed-in account. |
| School and outside opportunities | packages/core/src/opportunities.ts, apps/api/src/schools/discovery.ts and the workspace Explore, ExploreDetails and SchoolEvents components. Students can review matches, protect time and export a CV. In-school registration requires confirmation. External sign-up stays with the organiser. |
| Planner | packages/core/src/compass.ts and routines.ts. A 31-day plan uses Gulf time and five-minute breaks. The scheduler compares priority ordering against a deadline-first baseline for each task, respecting releases, study windows, repeat dates and combined unavailable time. |
| Calendars | CalendarAccess, CalendarSheet, calendar-import and calendar.worker in the manager workspace handle reads and previews. The local-calendar route calls calendar-feed for a bounded, read-only fetch. The service accepts only normalized source records with a matching version. Private feed URLs stay outside the journal. |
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

Evaluate school-approved provider connections, unattended refresh, timetable holidays and opt-in device notifications. Validate class timetables with real school administrators before a pilot. Test an intervention queue and richer longitudinal progress checks with counsellors. Keep weekly competition optional. Any tangible rewards require independent verification of completion, equitable access, abuse controls and school approval.
