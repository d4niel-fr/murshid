// Local review server for the hosted build. Bind only to loopback and send no
// browser headers, credentials or identifiers to the public judges endpoint.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';

const root = new URL('../dist/judges/', import.meta.url);
const site = 'https://murshid-judges.vercel.app';
const port = Number(process.env.PORT || 4373);
const host = '127.0.0.1:' + port;
const mime = {
  js: 'text/javascript',
  css: 'text/css',
  woff2: 'font/woff2',
  webp: 'image/webp',
  html: 'text/html',
};
createServer(async (req, res) => {
  const fail = (code) => {
    res.writeHead(code);
    res.end();
  };
  if (req.headers.host !== host) return fail(403);
  try {
    const path = new URL(req.url, 'http://' + host).pathname;
    res.setHeader('Cache-Control', 'no-store');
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
      for await (const part of req) {
        if (body.length + part.length > limit) return fail(413);
        body = Buffer.concat([body, part]);
      }
      const response = await fetch(site + path, {
        method: 'POST',
        headers: { 'content-type': type, origin: site },
        body,
        redirect: 'error',
        signal: AbortSignal.timeout(18500),
      });
      res.writeHead(response.status, { 'Content-Type': 'application/json' });
      return res.end(await response.text());
    }
    const { rewrites } = JSON.parse(await readFile(new URL('vercel.json', root), 'utf8'));
    const target = rewrites.find(({ source }) => source === path)?.destination ?? path;
    const file = target === '/' ? 'index.html' : target.slice(1);
    const type = mime[file.split('.').pop()];
    const approved = JSON.parse(await readFile(new URL('../judges-assets.json', root), 'utf8'));
    if (req.method !== 'GET' || !type || !approved.includes(file) || file.startsWith('api/'))
      return fail(404);
    const contents = await readFile(new URL(file, root));
    res.writeHead(200, { 'Content-Type': type });
    res.end(contents);
  } catch {
    return fail(503);
  }
}).listen(port, '127.0.0.1', () => console.info('Local judges preview http://' + host));
