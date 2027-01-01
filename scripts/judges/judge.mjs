import { createHmac } from 'node:crypto';

const endpoint = 'https://npunoxlmsdmrvdqtonjp.supabase.co/functions/v1/judges-ai';
const json = (body, status) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });

// Only the hosted judges build includes this Vercel function. Never forward cookies or browser credentials.
export async function proxy(request, env = process.env, send = fetch) {
  if (request.method !== 'POST') return json({ error: 'method' }, 405);
  const url = new URL(request.url);
  if (
    url.protocol !== 'https:' ||
    request.headers.get('origin') !== url.origin ||
    !['murshid-judges.vercel.app', env.VERCEL_URL, env.VERCEL_PROJECT_PRODUCTION_URL].includes(url.host)
  )
    return json({ error: 'origin' }, 403);
  const token = env.MURSHID_JUDGES_TOKEN;
  if (!token) return json({ error: 'unavailable' }, 503);
  if (request.headers.get('content-type') !== 'application/json') return json({ error: 'type' }, 415);
  if (Number(request.headers.get('content-length')) > 4096) return json({ error: 'size' }, 413);
  const body = await request.arrayBuffer();
  if (body.byteLength > 4096) return json({ error: 'size' }, 413);
  const ip = request.headers.get('x-vercel-forwarded-for') || 'unknown';
  const bucket = createHmac('sha256', token)
    .update(new Date().toISOString().slice(0, 10) + ':' + ip)
    .digest('hex')
    .slice(0, 32);
  try {
    const upstream = await send(endpoint, {
      method: 'POST',
      body,
      redirect: 'error',
      signal: AbortSignal.timeout(16500),
      headers: {
        Authorization: 'Bearer ' + token,
        'Content-Type': 'application/json',
        'X-Client-Bucket': bucket,
      },
    });
    if (!upstream.ok)
      return json(
        { error: upstream.status === 429 ? 'limit' : 'unavailable' },
        upstream.status === 429 ? 429 : upstream.status === 400 ? 400 : 503,
      );
    const data = await upstream.json();
    if ((data.source !== 'model' && data.source !== 'safety') || typeof data.text !== 'string')
      throw Error('Invalid reply');
    return json(
      {
        source: data.source,
        text: data.text,
        model: data.model,
        ...(data.source === 'model' && data.proposal && { proposal: data.proposal }),
      },
      200,
    );
  } catch {
    return json({ error: 'unavailable' }, 503);
  }
}

export default { fetch: (request) => proxy(request) };
