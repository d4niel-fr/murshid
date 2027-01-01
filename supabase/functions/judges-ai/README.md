# Hosted judges AI

The hosted build of murshid-judges.vercel.app calls its own Vercel function at `POST /api/judge`. The function authenticates to the separate Supabase `judges-ai` endpoint. GPT-6 Luna runs through OpenAI Responses with storage disabled. The school API, development-only `manager-ai` endpoint and private access code are independent.

## What leaves the browser

Use fictional inputs. Chat can send the current message and one previous model question in the same conversation. The student request adds calculated time slots, counts and preview status. A class deadline check sends a generic question with day numbers and aggregate results. Names, individual replies, calendars, event labels, reasons and class lists are excluded from automatic context. Typed text may contain details supplied by the visitor. Admin questions have no student context. The browser checks safety before sending. The server checks input and output. For free-form planning, the model returns a typed suggestion. The browser resolves the task or event, checks availability and deadlines, and shows a preview. Only Apply plan commits it to the fictional week. The model cannot publish work or change access.

The production build falls back to local planning on timeouts or service limits. The downloadable HTML keeps network requests disabled.

## Configuration

1. Apply the judges usage migration. Set `OPENAI_API_KEY` in Supabase secrets. Keep the current provider key server-side.
2. Generate a separate 32-byte random base64url token without padding. Store it as a sensitive production variable named `MURSHID_JUDGES_TOKEN` on the Vercel judges project. Set its lowercase SHA-256 hex digest in Supabase secrets as `MURSHID_JUDGES_SHA256`. Never paste either value into client source.
3. Deploy `judges-ai` with its sibling `manager-ai/student-safety.ts` module. The function authenticates its own server bearer credential. The service role can reserve up to 120 requests per UTC day across the demo and 12 per minute per network address. The database holds only counters and daily keyed address digests. A new day's reservation clears older rows.
4. Run `node scripts/build-judges.mjs`. Copy exactly the files in `dist/judges-assets.json` from `dist/judges` into a clean deployment directory, including the server function under `api/`. Stage the production configuration without assigning the public domain. Verify a model reply in each seat before promoting.

For a live smoke test, try “Move my physics report to half past six tomorrow evening” and check for a Tuesday 18:30 preview. Cancel it, select Plan my report and Family dinner, then approve the 19:00 preview. In Teacher, choose Check Tuesday. In Admin, ask how to enable Teams for a student. Confirm each POST returns HTTP 200, `source=model` and `model=gpt-6-luna`. A blocked homework request should produce no POST. Live checks use the shared budget.
