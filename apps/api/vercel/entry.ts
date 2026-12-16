// Vercel Node.js function entry (Build Output API, built by scripts/build-vercel.mjs).
import { getRequestListener } from '@hono/node-server';
import { buildApi } from '../src/app';

const ready = buildApi({ seed: false });
export default getRequestListener(async (req) => ready.app.fetch(req));
