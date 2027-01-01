// Loopback only. Re-use the judges API, with no credentials or browser metadata.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';

const origin = 'https://murshid-judges.vercel.app';
const port = Number(process.env.PORT || 4380);
const host = '127.0.0.1:' + port;
const files = new Map([
  ['/', 'index.html'],
  ['/references', 'References.html'],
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
    if (path === '/api/judge') {
      if (
        req.method !== 'POST' ||
        req.headers.origin !== 'http://' + host ||
        req.headers['content-type'] !== 'application/json'
      )
        return fail(403);
      let body = Buffer.alloc(0);
      for await (const chunk of req) {
        if (body.length + chunk.length > 4096) return fail(413);
        body = Buffer.concat([body, chunk]);
      }
      const abort = new AbortController();
      res.once('close', () => {
        if (!res.writableEnded) abort.abort();
      });
      const upstream = await fetch(origin + path, {
        method: 'POST',
        redirect: 'error',
        headers: { 'content-type': 'application/json', origin },
        body,
        signal: AbortSignal.any([abort.signal, AbortSignal.timeout(18500)]),
      });
      res.writeHead(upstream.status, { 'Content-Type': 'application/json' });
      res.end(await upstream.text());
      return;
    }
    if (!files.has(path) || !['GET', 'HEAD'].includes(req.method)) return fail(404);
    const body = await readFile(new URL(files.get(path), root));
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Content-Length': body.length });
    res.end(req.method === 'HEAD' ? undefined : body);
  } catch {
    if (!res.headersSent) fail(503);
    else res.end();
  }
}).listen(port, '127.0.0.1', () => console.log('Murshid · http://' + host + '/'));
