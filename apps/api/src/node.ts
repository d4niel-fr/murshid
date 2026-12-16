import { serve } from '@hono/node-server';
import { existsSync } from 'node:fs';
import { createSeededApp, buildApi } from './app';
import { stripPrefix } from './lib/mount';

// Optional local testing only. Never bundle this file into a deployment.
if (!process.env.VERCEL && existsSync('.env.nim.local')) process.loadEnvFile('.env.nim.local');
if (existsSync('.env')) process.loadEnvFile('.env');
const port = Number(process.env.PORT ?? 8787);
const { app, deps } = process.env.SEED_DATA === 'true' ? await createSeededApp() : buildApi({ seed: false });
// also answers under /api, the path the API has on Vercel (and under `vercel dev`)
// the socket's address goes along (as env.incoming), so rate limits see the real client (see lib/security.ts)
serve(
  {
    ...(process.env.GATEWAY_MODE === 'nvidia' ? { hostname: '127.0.0.1' } : {}),
    fetch: (req, env) => app.fetch(stripPrefix(req, '/api'), env),
    port,
  },
  () => {
    console.log(`Murshid API on http://localhost:${port} (auth: ${deps.config.authMode})`);
  },
);
