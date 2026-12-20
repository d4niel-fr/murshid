# Private workspace AI

The student, teacher and admin workspace chats use a local-only development proxy at /local-ai. The older API health report describes a separate chat engine. Signing in to a school does not grant private beta access.

Apply the manager_ai_budget migration. Keep OPENAI_API_KEY in Supabase secrets. Generate independent base64url values from at least 18 random bytes for the private browser code and server token. In the ignored apps/web/.env.local file, set MURSHID_LOCAL_CODE_SHA256 to the SHA-256 hex digest of the code and MURSHID_LOCAL_EDGE_TOKEN to the server token. Set MURSHID_AI_CODE_SHA256 in Supabase to the SHA-256 hex digest of the server token. The browser code alone cannot invoke the hosted function. Deploy with the repository config using `supabase functions deploy manager-ai --use-api`. The function checks the private credential on every POST. No interactive Supabase login is required. Never commit the code or place it in a URL.

Run `node --test supabase/functions/manager-ai/handler.test.mjs` on Node 22.18 or newer. Verify the localhost origin and code check before using synthetic prompts. Only the current cloud message and up to two prior cloud exchanges go to the Responses API with storage disabled. The app does not attach calendar entries or school records. Voice clips go separately to transcription and the returned draft stays editable. Use synthetic data only. Neither API request includes the test credential.

The beta permits 60 model attempts and 10 clips up to 45 seconds per UTC day, shared across code holders. Reservations count even if OpenAI fails. Only counts are stored in manager_ai_usage. Avoid logging credentials, messages or audio.
