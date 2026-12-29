import { upstreamMessage } from '@/lib/manager-ai';
import { safeIntercept } from '@/lib/student-safety';
import { createHash, timingSafeEqual } from 'node:crypto';

const edge = 'https://npunoxlmsdmrvdqtonjp.supabase.co/functions/v1/manager-ai';
const local = new Set(['http://localhost:3000', 'http://127.0.0.1:3000']);

// A browser test code never doubles as the upstream credential. Only the
// loopback dev server has the separate secret the hosted function requires.
export async function POST(req: Request) {
  const origin = req.headers.get('origin') ?? '';
  const hash = process.env.MURSHID_LOCAL_CODE_SHA256;
  const secret = process.env.MURSHID_LOCAL_EDGE_TOKEN;
  const fail = (status: number, error: string) => Response.json({ error }, { status });
  if (process.env.NODE_ENV !== 'development' || process.env.VERCEL || !secret || !hash)
    return fail(404, 'disabled');
  if (!local.has(origin) || new URL(origin).host !== req.headers.get('host')) return fail(403, 'origin');
  const code = /^Bearer ([A-Za-z0-9_-]{22,64})$/.exec(req.headers.get('authorization') ?? '')?.[1];
  if (
    !code ||
    !/^[0-9a-f]{64}$/.test(hash) ||
    !timingSafeEqual(createHash('sha256').update(code).digest(), Buffer.from(hash, 'hex'))
  )
    return fail(401, 'locked');
  const type = req.headers.get('content-type');
  if (type !== 'application/json' && type !== 'application/octet-stream') return fail(415, 'type');
  const length = Number(req.headers.get('content-length'));
  if (!length || length > (type === 'application/json' ? 24000 : 45 * 32000)) return fail(413, 'size');
  try {
    let body: string | ArrayBuffer;
    if (type === 'application/json') {
      const q = await req.json().catch(() => null);
      const json = q && upstreamMessage(q);
      if (!json) return fail(400, 'input');
      if (!json.check) {
        const blocked = safeIntercept(q.message, q.history);
        if (blocked)
          return Response.json(
            { source: 'safety', text: blocked.text },
            { headers: { 'Cache-Control': 'no-store' } },
          );
      }
      body = JSON.stringify(json);
    } else body = await req.arrayBuffer();
    const upstream = await fetch(edge, {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + secret, 'Content-Type': type, Origin: origin },
      body,
      redirect: 'error',
      cache: 'no-store',
      signal: AbortSignal.timeout(31000),
    });
    return Response.json(await upstream.json(), {
      status: upstream.status,
      headers: { 'Cache-Control': 'no-store' },
    });
  } catch {
    return fail(503, 'unavailable');
  }
}
