// Entry for the "api" service in the root vercel.json. Vercel's Hono builder loads the bundle built from this file
// (server.mjs at the service root, see scripts/build-service.mjs). Requests arrive as /api/...; the API's routes start at /.
import { Hono } from 'hono';
import { buildApi } from '../src/app';
import { stripPrefix } from '../src/lib/mount';

const ready = buildApi({ seed: false });
const app = new Hono();
app.all('*', async (c) => ready.app.fetch(stripPrefix(c.req.raw, '/api')));

export default app;
