// Loopback only. Re-use the judges API, with no credentials or browser metadata.
import { createServer } from 'node:http';
import { localFaces, localTypography } from './local-fonts.mjs';
import { readFile } from 'node:fs/promises';

const origin = 'https://murshid-judges.vercel.app';
const port = Number(process.env.PORT || 4388);
const host = '127.0.0.1:' + port;
const typography = await localFaces();
const files = new Map([
  ['/', 'index.html'],
  ['/tour', 'index.html'],
  ['/judges', 'index.html'],
  ['/references', 'References.html'],
  ['/References.html', 'References.html'],
  ['/studio', 'Murshid studio.html'],
  ['/layout', 'LAYOUT.html'],
  ['/study', 'COMPONENTS.html'],
  ['/study/COMPONENTS.html', 'COMPONENTS.html'],
  ['/offline', 'Murshid offline.html'],
  ['/motion', 'Murshid motion.html'],
]);
const root = new URL('../../dist/personal-agent/', import.meta.url);
createServer(async (req, res) => {
  const fail = (status) => {
    res.writeHead(status);
    res.end();
  };
  if (req.headers.host !== host) return fail(403);
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');
  try {
    const path = new URL(req.url, 'http://' + host).pathname;
    if (typography.has(path) && (req.method === 'GET' || req.method === 'HEAD')) {
      if (req.headers['sec-fetch-site'] && !['none', 'same-origin'].includes(req.headers['sec-fetch-site']))
        return fail(403);
      const data = typography.get(path);
      res.writeHead(200, {
        'Content-Type': 'font/woff2',
        'Content-Length': data.length,
        'Cross-Origin-Resource-Policy': 'same-origin',
      });
      res.end(req.method === 'GET' ? data : undefined);
      return;
    }
    if (path === '/api/judge') {
      const type = req.headers['content-type'];
      const voice = type === 'application/octet-stream';
      const limit = voice ? 20 * 32000 : 4096;
      if (
        req.method !== 'POST' ||
        req.headers.origin !== 'http://' + host ||
        (!voice && type !== 'application/json')
      )
        return fail(403);
      let body = Buffer.alloc(0);
      for await (const chunk of req) {
        if (body.length + chunk.length > limit) return fail(413);
        body = Buffer.concat([body, chunk]);
      }
      const abort = new AbortController();
      res.once('close', () => {
        if (!res.writableEnded) abort.abort();
      });
      const upstream = await fetch(origin + path, {
        method: 'POST',
        redirect: 'error',
        headers: { 'content-type': type, origin },
        body,
        signal: AbortSignal.any([abort.signal, AbortSignal.timeout(18500)]),
      });
      res.writeHead(upstream.status, { 'Content-Type': 'application/json' });
      res.end(await upstream.text());
      return;
    }
    if (!files.has(path) || !['GET', 'HEAD'].includes(req.method)) return fail(404);
    const body = await readFile(new URL(files.get(path), root));
    const page =
      typography.size !== 5
        ? body
        : Buffer.from(
            body
              .toString()
              .replace('font-src data:;', "font-src 'self' data:;")
              .replace('</head>', '<style data-local-typography>' + localTypography + '</style></head>'),
          );
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Content-Length': page.length });
    res.end(req.method === 'HEAD' ? undefined : page);
  } catch {
    if (!res.headersSent) fail(503);
    else res.end();
  }
}).listen(port, '127.0.0.1', () => console.log('Murshid · http://' + host + '/'));
