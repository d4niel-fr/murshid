/**
 * The public demo: anyone can try Murshid as the fictional demo student, teachers and school admin, with no sign-up.
 *
 * In a demo build (AUTH_MODE=dev) every request without a sign-in token is a demo request. In production
 * (AUTH_MODE=jwt) the demo runs next to real accounts: a request is a demo request only when it carries no token and
 * says `x-murshid-demo: 1`, and PUBLIC_DEMO is not "off". Such "strict" demo requests can only reach fictional data:
 * seeded demo students, teachers and admins of schools that are not real, never a signed-up account, a real school
 * or Murshid's own admin.
 */
import { HTTPException } from 'hono/http-exception';
import type { Ctx } from './context';

/** A request using the demo's identity headers instead of a sign-in token. */
export function demoRequest(c: Ctx): boolean {
  if (c.req.header('authorization')) return false;
  const { config } = c.get('deps');
  if (config.authMode === 'dev') return true;
  return config.publicDemo && c.req.header('x-murshid-demo') === '1';
}

/** A demo request next to real accounts: it may only touch fictional data. */
export function strictDemo(c: Ctx): boolean {
  return demoRequest(c) && c.get('deps').config.authMode !== 'dev';
}

export const demoOnlyFictional = (): never => {
  throw new HTTPException(403, { message: 'the public demo only opens the demo school and demo students', cause: { code: 'demo_fictional_only' } });
};
