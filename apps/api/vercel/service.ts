// Entry for the "api" service in the root vercel.json. Vercel's Hono builder loads the bundle built from this file
// (server.mjs at the service root, see scripts/build-service.mjs). Requests arrive as /api/...; the API's routes start at /.
// The deployment carries the fictional demo school so judges and visitors see a lived-in portal with no sign-up.
// Demo edits live in memory per function instance and reset on a cold start. Real accounts never see demo data.
import { Hono } from 'hono';
import { createSeededApp } from '../src/app';
import { stripPrefix } from '../src/lib/mount';

const ready = createSeededApp();
const app = new Hono();
app.all('*', async (c) => (await ready).app.fetch(stripPrefix(c.req.raw, '/api')));

export default app;
