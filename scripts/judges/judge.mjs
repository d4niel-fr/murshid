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
  const type = request.headers.get('content-type');
  const voice = type === 'application/octet-stream';
  if (!voice && type !== 'application/json') return json({ error: 'type' }, 415);
  const limit = voice ? 20 * 32000 : 4096;
  if (Number(request.headers.get('content-length')) > limit) return json({ error: 'size' }, 413);
  if (!request.body) return json({ error: 'input' }, 400);
  const chunks = [];
  let size = 0;
  try {
    for await (const chunk of request.body) {
      size += chunk.byteLength;
      if (size > limit) return json({ error: 'size' }, 413);
      chunks.push(chunk);
    }
  } catch {
    return json({ error: 'input' }, 400);
  }
  if (!size || (voice && (size < 6400 || size % 2))) return json({ error: 'input' }, 400);
  const body = await new Blob(chunks).arrayBuffer();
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
        'Content-Type': type,
        'X-Client-Bucket': bucket,
      },
    });
    if (!upstream.ok)
      return json(
        { error: upstream.status === 429 ? 'limit' : 'unavailable' },
        upstream.status === 429 ? 429 : upstream.status === 400 ? 400 : 503,
      );
    const data = await upstream.json();
    if (voice) {
      if (
        data.source !== 'transcript' ||
        typeof data.text !== 'string' ||
        !data.text.trim() ||
        data.text.length > 2048
      )
        return json({ error: 'audio' }, 400);
      return json({ source: 'transcript', text: data.text.trim() }, 200);
    }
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
