/**
 * The student's own Murshid bot: the head, the eyes, the body colour, the eye colour and the glow around it. Saved per
 * person in the state store (the database when one is configured), so the bot a student made follows them to every
 * device and shows everywhere in the app. Visitors to the public demo get their own copy per browser.
 */
import { HTTPException } from 'hono/http-exception';
import { z } from 'zod';
import { demoRequest } from '../lib/demo';
import type { Ctx } from '../lib/context';
import { MemoryBackend, type StateBackend } from '../lib/durable';
import type { Api } from '../lib/router';

export const MASCOT_SHAPES = ['orb', 'pebble', 'cube', 'capsule'] as const;
export const MASCOT_FACES = ['tall', 'round', 'wide', 'mono'] as const;
export const MASCOT_COLORS = ['royal', 'navy', 'sky', 'teal', 'violet', 'coral', 'lime', 'graphite'] as const;
export const MASCOT_GLOWS = ['auto', 'ink', 'white', 'sky', 'lime'] as const;
export const MASCOT_AURAS = ['none', 'soft', 'neon'] as const;

export const MascotBody = z.object({
  shape: z.enum(MASCOT_SHAPES),
  face: z.enum(MASCOT_FACES),
  color: z.enum(MASCOT_COLORS),
  glow: z.enum(MASCOT_GLOWS),
  aura: z.enum(MASCOT_AURAS).default('none'),
}).strict();
export type MascotLook = z.output<typeof MascotBody>;

/** demo user ids and device ids become part of storage keys */
const DEV_ID = /^[\w.@-]{1,64}$/;
const DEVICE = /^[a-z0-9-]{8,40}$/;

export function registerMascot(api: Api, backend: StateBackend | null) {
  const docs = backend ?? new MemoryBackend();
  const owner = async (c: Ctx): Promise<string> => {
    const { whoami } = c.get('deps');
    if (whoami && !demoRequest(c)) return (await whoami(c)).authUserId;
    const dev = c.req.header('x-dev-user') ?? c.req.header('x-dev-user-id');
    if (!dev) throw new HTTPException(401, { message: 'sign in to save your Murshid' });
    if (!DEV_ID.test(dev)) throw new HTTPException(400, { message: 'bad demo user id' });
    // everyone in the public demo shares the demo student: each browser keeps its own bot
    const device = c.req.header('x-murshid-device');
    if (device !== undefined && !DEVICE.test(device)) throw new HTTPException(400, { message: 'bad device id' });
    return device ? `dev:${dev}:${device}` : `dev:${dev}`;
  };
  const key = (who: string) => `mascot:${who}`;

  api.route({ method: 'get', path: '/me/mascot', tag: 'sync', auth: 'custom', durable: 'none', summary: 'My Murshid bot (null until I change it)' },
    async (c) => {
      const k = key(await owner(c));
      const got = (await docs.load([k]))[k];
      const saved = got?.data as { look?: unknown; updatedAt?: string } | undefined;
      const parsed = saved ? MascotBody.safeParse(saved.look) : null;
      return c.json({ mascot: parsed?.success ? parsed.data : null, updatedAt: parsed?.success ? saved?.updatedAt ?? null : null });
    });

  api.route({ method: 'put', path: '/me/mascot', tag: 'sync', auth: 'custom', durable: 'none', body: MascotBody, summary: 'Save my Murshid bot (the latest save wins)' },
    async (c, { body }) => {
      const k = key(await owner(c));
      const look = body as MascotLook;
      for (let attempt = 0; attempt < 4; attempt++) {
        const cur = (await docs.versions([k]))[k] ?? 0;
        const res = await docs.save(k, { look, updatedAt: new Date().toISOString() }, cur);
        if (res.ok) return c.json({ mascot: look, version: res.version });
      }
      throw new HTTPException(409, { message: 'saved on another device at the same moment: try again' });
    });
}
