// Prepare a fresh, allowlisted build directory. Never link or deploy from
// the checkout, where a different set of routes is defined.
import { mkdtemp, writeFile, readFile, mkdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';

const root = fileURLToPath(new URL('../../', import.meta.url));
const preview = resolve(root, 'dist/personal-agent');
const headers = (map) => Object.entries(map).map(([key, value]) => ({ key, value }));
const base = {
  'X-Content-Type-Options': 'nosniff',
  'X-Robots-Tag': 'noindex, nofollow',
  'Referrer-Policy': 'no-referrer',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  'X-Frame-Options': 'DENY',
  'Content-Security-Policy': "frame-ancestors 'none'; object-src 'none'; base-uri 'none'",
  'Cache-Control': 'no-store',
};
const files = {
  'index.html': 'index.html',
  'Murshid offline.html': 'offline.html',
  'Murshid motion.html': 'motion.html',
  'Murshid studio.html': 'studio.html',
  'LAYOUT.html': 'layout.html',
};

// Build the deployment manifest from this run's writes. Never scan dist for files to publish.
export async function stageJudges(out) {
  await mkdir(resolve(out, 'api'), { recursive: true });
  const published = [];
  async function put(name, body) {
    await writeFile(resolve(out, name), body);
    published.push(name);
  }
  for (const [name, dest] of Object.entries(files)) {
    const bytes = await readFile(resolve(preview, name));
    const html = bytes.toString();
    assert.doesNotMatch(
      html,
      /sk-proj-|sb_secret_|MURSHID_(?:JUDGES|PLANNER)_TOKEN|SUPABASE_SERVICE_ROLE_KEY|\/Users\/|file:\/\/|data-local-typography|\.supabase\.co|\/type\/melange/,
    );
    if (dest !== 'layout.html') {
      const js = html.match(/<script>([\s\S]+?)<\/script>/)?.[1];
      assert.ok(
        js && html.includes("script-src 'sha256-" + createHash('sha256').update(js).digest('base64') + "'"),
      );
      assert.ok(html.includes(dest === 'index.html' ? "connect-src 'self'" : "connect-src 'none'"));
    }
    await put(dest, bytes);
  }
  await put('api/judge.js', await readFile(resolve(root, 'scripts/judges/judge.mjs')));
  await put('api/account.js', await readFile(resolve(root, 'scripts/judges/account.mjs')));
  await put('robots.txt', 'User-agent: *\nDisallow: /\n');
  await put('package.json', JSON.stringify({ private: true, type: 'module' }));
  await put(
    'vercel.json',
    JSON.stringify(
      {
        framework: null,
        headers: [
          { source: '/(.*)', headers: headers(base) },
          // These paths all serve the same interactive document. This policy follows
          // client-side navigation from login to the planner. The microphone is
          // requested only from a user gesture in the chat composer.
          ...['/', '/index.html', '/judges', '/tour', '/demo', '/app', '/login', '/signup'].map(
            (source) => ({
              source,
              headers: headers({ 'Permissions-Policy': 'camera=(), microphone=(self), geolocation=()' }),
            }),
          ),
        ],
        rewrites: [
          'offline',
          'motion',
          'studio',
          'layout',
          'judges',
          'tour',
          'demo',
          'login',
          'signup',
          'app',
        ].map((name) => ({
          source: '/' + name,
          destination: ['judges', 'tour', 'demo', 'login', 'signup', 'app'].includes(name)
            ? '/index.html'
            : '/' + name + '.html',
        })),
      },
      null,
      2,
    ),
  );
  return published;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const out = await mkdtemp(resolve(tmpdir(), 'murshid-clay-stage-'));
  await stageJudges(out);
  console.log(out);
}
