import { createHmac } from 'node:crypto';
const endpoint = 'https://npunoxlmsdmrvdqtonjp.supabase.co/functions/v1/personal-planner';
const cookie = '__Host-murshid-plan';
const pair = /^[A-Za-z0-9._-]{40,3300}~[A-Za-z0-9._-]{8,300}$/;
const commands = new Set(['read', 'register', 'login', 'logout', 'ask', 'save']);

// One same-origin entry point. Do not relay user Authorization, arbitrary
// headers, third-party cookies, redirects or provider error bodies.
export async function proxy(request, env = process.env, send = fetch) {
  const headers = new Headers({
    'Cache-Control': 'private, no-store',
    'X-Content-Type-Options': 'nosniff',
  });
  const json = (body, status) => Response.json(body, { status, headers });
  const fail = (status, error) => json({ error }, status);
  const session = (value = '') =>
    headers.set(
      'Set-Cookie',
      cookie + '=' + value + '; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=' + (value ? 604800 : 0),
    );
  const url = new URL(request.url);
  if (request.method !== 'POST') return fail(405, 'method');
  if (
    url.protocol !== 'https:' ||
    request.headers.get('origin') !== url.origin ||
    !['murshid-judges.vercel.app', env.VERCEL_URL, env.VERCEL_PROJECT_PRODUCTION_URL].includes(url.host)
  )
    return fail(403, 'origin');
  const token = env.MURSHID_PLANNER_TOKEN;
  if (!token) return fail(503, 'unavailable');
  if (request.headers.get('content-type') !== 'application/json') return fail(415, 'type');
  if (Number(request.headers.get('content-length')) > 65536) return fail(413, 'size');
  if (!request.body) return fail(400, 'input');
  let body, action;
  try {
    const chunks = [];
    let size = 0;
    for await (const chunk of request.body) {
      if ((size += chunk.byteLength) > 65536) return fail(413, 'size');
      chunks.push(chunk);
    }
    body = await new Blob(chunks).arrayBuffer();
    action = JSON.parse(new TextDecoder().decode(body))?.action;
    if (!commands.has(action) || (action !== 'save' && size > 4096)) return fail(400, 'input');
  } catch {
    return fail(400, 'input');
  }
  const creds = action === 'register' || action === 'login';
  const current = request.headers
    .get('cookie')
    ?.split(/;\s*/)
    .find((c) => c.startsWith(cookie + '='))
    ?.slice(cookie.length + 1);
  if (!creds && !pair.test(current ?? '')) {
    if (current) session();
    return action === 'logout' ? json({ ok: true }, 200) : fail(401, 'signed_out');
  }
  if (action === 'logout') session();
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
      signal: AbortSignal.timeout(24000),
      headers: {
        Authorization: 'Bearer ' + token,
        'Content-Type': 'application/json',
        'X-Client-Bucket': bucket,
        ...(!creds && { 'X-Planner-Session': current }),
      },
    });
    const data = await upstream.json();
    const val = upstream.headers.get('x-planner-session');
    if ((val || (creds && upstream.ok)) && !pair.test(val ?? '')) throw Error('bad session');
    // Auth may have rotated a valid session before a stale save or model
    // timeout. Keep that rotation even when the requested action failed.
    if (val && action !== 'logout' && (upstream.ok || !creds)) session(val);
    if (!upstream.ok) {
      const known = [
        'taken',
        'limit',
        'credentials',
        'signed_out',
        'changed',
        'stale',
        'events',
        'password',
        'input',
      ];
      if (data.error === 'signed_out' && !creds) session();
      return known.includes(data.error) ? fail(upstream.status, data.error) : fail(503, 'unavailable');
    }
    if (action === 'logout') return json({ ok: true }, 200);
    if (action === 'ask') {
      const { source, text, model, proposal } = data;
      if (!['model', 'safety'].includes(source) || typeof text !== 'string' || !text.trim())
        throw Error('reply');
      return json({ source, text, ...(source === 'model' && { model, proposal }) }, 200);
    }
    const { handle, revision, events } = data;
    if (typeof handle !== 'string' || !Number.isInteger(revision) || !Array.isArray(events))
      throw Error('snapshot');
    return json({ handle, revision, events }, 200);
  } catch {
    return fail(503, 'unavailable');
  }
}
export default { fetch: (req) => proxy(req) };
