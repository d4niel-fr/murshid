import { readCalendarLink } from '@/lib/calendar-feed';

export const runtime = 'nodejs';
const origins = new Set(['http://localhost:3000', 'http://127.0.0.1:3000']);
const headers = { 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' };

// The private subscription address stays in the request body. Do not log it, put
// it in a query string, echo upstream error text, or send it to the school API.
export async function POST(req: Request) {
  const fail = (status: number) => new Response(null, { status, headers });
  if (process.env.NODE_ENV !== 'development' || process.env.VERCEL) return fail(404);
  const origin = req.headers.get('origin') ?? '';
  if (!origins.has(origin) || new URL(origin).host !== req.headers.get('host')) return fail(403);
  if (req.headers.get('content-type') !== 'application/json') return fail(415);
  const length = Number(req.headers.get('content-length'));
  if (!length || length > 8192) return fail(413);
  try {
    const body = await req.json();
    if (typeof body?.link !== 'string' || body.link.length > 4096) return fail(400);
    const calendar = await readCalendarLink(body.link);
    return new Response(calendar, { headers: { ...headers, 'Content-Type': 'text/plain; charset=utf-8' } });
  } catch {
    return fail(422);
  }
}
