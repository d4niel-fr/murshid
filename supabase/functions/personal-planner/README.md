# Personal planner

The [judges site](https://murshid-judges.vercel.app/) offers a fictional class and a separate, optional account. The sample week runs in memory. The personal planner uses the current date in Dubai, starts with an empty calendar and saves changes only after approval. There is no connection to a real school, calendar provider or Teams.

## Accounts and data

- `/signup`, `/login` and `/app` use the same document and `POST /api/account`. Accounts use a username and password. Save both. This version has no email recovery. The server creates a non-deliverable, random Auth identifier and never requests an email address. These usernames are separate from accounts on the school portal.
- The proxy requires the same origin. Supabase Auth credentials live in a Secure, HttpOnly, SameSite=Strict host cookie with a seven-day lifetime, renewed on token refresh. Sign-out clears it and ends the current Supabase session. Other tabs receive a sign-in or sign-out notification. The browser never sees a service key.
- The storage row contains an owner, username, random Auth mapping, calendar revision and up to 150 approved events. The planner does not save transcripts. The verified owner can read their own calendar under row-level security. The edge function checks the handle and revision, validates each event and conditions the write on both the owner and current revision. An older tab must reload after a conflicting update.
- Chat sends the current message, optional preceding question and the coming week’s occupied time ranges to GPT-6 Luna with response storage off. The client does not automatically include usernames or calendar titles. Avoid sensitive details. A model response can propose an edit. Only a separate approved save can commit it. If AI is unavailable the calendar editor still works. The microphone uses [the separate transcription route](../judges-ai/README.md).
- Shared usage counters allow up to 120 AI requests per UTC day across the site, and 12 per minute per service bucket. Account limits are six registrations per hour, ten login attempts per minute, 90 reads per minute and 30 saves per minute per bucket. The service stores keyed buckets, without raw IP addresses or messages.

## Release

1. Apply the judges usage migration and `20270102000010_planner_accounts.sql`. Keep the existing judges API secret separate. Use the same server-side provider configuration as the judges service.
2. Generate a fresh, private 32-byte base64url token without padding. Set its lowercase SHA-256 hex digest as `MURSHID_PLANNER_SHA256` in Supabase secrets and the token as `MURSHID_PLANNER_TOKEN` in the judges project’s sensitive server environment. Never put either into browser code, a command line argument, a tracked file or an export.
3. Deploy `personal-planner` with the adjacent modules, `../judges-ai/input.ts` and `../manager-ai/student-safety.ts`. The function verifies its dedicated server credential and the user's Supabase identity. The public gateway JWT check is disabled only for this server-authenticated endpoint in its own function configuration.
4. Run `node --test supabase/functions/personal-planner/handler.test.mjs`, `node scripts/build-judges.mjs` and `node design/personal-agent/verify.mjs`. Publish only the files in `dist/judges-assets.json` from the standalone build. Do not publish the repository or a local environment file.
5. Verify sign-up, a custom prompt, approval, reload, logout and login with disposable data. Check a separate account sees an empty calendar. Open the sample week, start a conversation, reload it and confirm the conversation is gone. Confirm that personal events remain separate.
