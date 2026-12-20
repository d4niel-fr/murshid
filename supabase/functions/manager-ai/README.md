# Private workspace AI

The student, teacher and admin workspace chats use this function directly. The older API health report describes a separate chat engine. Signing in to a school does not grant private beta access.

Apply the manager_ai_budget migration. Set PUBLIC_WEB_URL to the website origin and OPENAI_API_KEY in Supabase secrets. Generate 18 random bytes as base64url, keep the code private, and set MURSHID_AI_CODE_SHA256 to its lowercase SHA-256 hex digest. Rotating the digest revokes the previous code. Deploy with the repository config using `supabase functions deploy manager-ai --use-api`. The function checks the private credential on every POST. No interactive Supabase login is required. Never commit the code or place it in a URL.

Run `node --test supabase/functions/manager-ai/handler.test.mjs` on Node 22.18 or newer. Verify the production origin and code check before using synthetic prompts. Only the current cloud message and up to two prior cloud exchanges go to the Responses API with storage disabled. The app does not attach calendar entries or school records. Voice clips go separately to transcription and the returned draft stays editable. Use synthetic data only. Neither API request includes the test credential.

The beta permits 60 model attempts and 10 clips up to 45 seconds per UTC day, shared across code holders. Reservations count even if OpenAI fails. Only counts are stored in manager_ai_usage. Avoid logging credentials, messages or audio.
