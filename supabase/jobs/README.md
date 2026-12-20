# Murshid scheduled jobs

Supabase Cron calls `teams-sync` daily at 11:00 UTC (15:00 Dubai) and `daily-reminders` at 13:00 UTC (17:00 Dubai). Both functions read the same service-only `murshid_state` documents as the API. Neither imports demo data. The reminder job records in-app notifications, including Sunday parent summaries, and deduplicates them across invocations. The old API routes remain available for manual use with their separate `CRON_SECRET`. Keep Vercel schedules off.

## Deploy or update

From the repository root with dependencies installed, run the following commands against the Murshid project. The build generates an ignored bundle from the API workspace.

```sh
node apps/api/scripts/build-edge.mjs
supabase functions deploy teams-sync --use-api --project-ref npunoxlmsdmrvdqtonjp
supabase functions deploy daily-reminders --use-api --project-ref npunoxlmsdmrvdqtonjp
```

For a first install, apply the [state migration](../migrations/20261106000006_durable_state.sql) and [setup.sql](setup.sql) as the database owner in one transaction. No seed is required. The dispatcher pins the production origin. Change it and the deployment target together for a separate environment.

- In Supabase Vault, store the project's legacy anon JWT as `murshid_anon_jwt` and a fresh 32-byte random hex string as `murshid_cron_secret`. Set the identical hex string as the Edge secret `MURSHID_CRON_SECRET`. Keep JWT verification on. The dispatcher signs the job name and Unix timestamp. Signatures expire after 90 seconds. Rotate the two copies of the scheduler secret together.
- Keep the platform-provided `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` server-side. Configure the web API for the same Supabase backend per [setup](../../docs/SETUP.md). Verify that its health endpoint reports Supabase storage. Browser-only demo changes never enter the job queue.
- Set `PUBLIC_WEB_URL` on Edge. For school sync, use the approved Graph application's `MS_CLIENT_ID` and `MS_CLIENT_SECRET` on Edge and in the API. Complete tenant consent via the school portal. With no connected schools the job reports idle. A connected school without credentials returns 503.
- For opt-in external delivery, configure the same Resend and Web Push settings on Edge as on the API. Without those credentials, notifications stay in the in-app inbox. Counts describe saved notifications, not external delivery.

## Verify and schedule

On an empty project or during an approved job run, execute each dispatch and note the two returned IDs. A dispatch runs real work for any eligible accounts. Check the responses in a separate transaction after pg_net processes the queue.

```sql
select murshid_jobs.dispatch('teams-sync'), murshid_jobs.dispatch('daily-reminders');
-- Replace the sample IDs with the returned values.
select id, status_code, content, timed_out, error_msg from net._http_response where id in (1,2);
```

Apply [schedule.sql](schedule.sql) after both checks pass. Check `cron.job` for the two active jobs and `cron.job_run_details` for scheduler failures. A successful enqueue alone does not establish HTTP success. Inspect the Edge invocation logs too. To pause, run the following as the job owner. Reapply the schedule script to resume.

```sql
select cron.alter_job(jobid, active := false) from cron.job
where jobname in ('murshid-teams-sync', 'murshid-daily-reminders');
```
