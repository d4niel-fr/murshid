// Vercel Node.js function entry (Build Output API, built by scripts/build-vercel.mjs).
// Carries the fictional demo school (see vercel/service.ts). Demo edits reset on a cold start.
import { getRequestListener } from '@hono/node-server';
import { createSeededApp } from '../src/app';

const ready = createSeededApp();
export default getRequestListener(async (req) => (await ready).app.fetch(req));
