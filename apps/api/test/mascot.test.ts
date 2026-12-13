import { sign } from 'hono/jwt';
import { describe, expect, it } from 'vitest';
import { createSeededApp } from '../src/app';
import { NOW, setup } from './helpers';

const LOOK = { shape: 'cube', face: 'wide', color: 'coral', glow: 'white', aura: 'neon' };
const SECRET = 'mascot-test-secret-0123456789abcdef';

describe('my Murshid bot is saved per person', () => {
  it('starts empty, saves, reads back and is separate per demo browser', async () => {
    const { call } = await setup();
    const a = { 'x-dev-user': 'demo-g11', 'x-murshid-device': 'device-aaaa-1111' };
    const b = { 'x-dev-user': 'demo-g11', 'x-murshid-device': 'device-bbbb-2222' };
    expect((await call('GET', '/me/mascot', { headers: a })).body).toEqual({ mascot: null, updatedAt: null });
    const put = await call('PUT', '/me/mascot', { headers: a, body: LOOK });
    expect(put.status).toBe(200);
    const got = await call('GET', '/me/mascot', { headers: a });
    expect(got.body.mascot).toEqual(LOOK);
    expect(typeof got.body.updatedAt).toBe('string');
    expect((await call('GET', '/me/mascot', { headers: b })).body.mascot).toBeNull();
    // a later save wins
    await call('PUT', '/me/mascot', { headers: a, body: { ...LOOK, color: 'teal' } });
    expect((await call('GET', '/me/mascot', { headers: a })).body.mascot.color).toBe('teal');
  });

  it('fills in the glow for older saves and refuses unknown values', async () => {
    const { call } = await setup();
    const h = { 'x-dev-user': 'demo-g11', 'x-murshid-device': 'device-cccc-3333' };
    const { aura: _drop, ...old } = LOOK;
    expect((await call('PUT', '/me/mascot', { headers: h, body: old })).body.mascot.aura).toBe('none');
    expect((await call('PUT', '/me/mascot', { headers: h, body: { ...LOOK, color: 'rainbow' } })).status).toBe(400);
    expect((await call('PUT', '/me/mascot', { headers: h, body: { ...LOOK, extra: 1 } })).status).toBe(400);
    expect((await call('GET', '/me/mascot', { headers: { ...h, 'x-murshid-device': '../../etc' } })).status).toBe(400);
    expect((await call('GET', '/me/mascot')).status).toBe(401);
  });

  it('with real sign-in each student has their own bot and dev headers are refused', async () => {
    const built = await createSeededApp({ now: () => NOW, config: { authMode: 'jwt', jwtSecret: SECRET }, rateLimit: false });
    const tok = (sub: string) => sign({ sub, email: `${sub}@example.com`, aud: 'authenticated', role: 'authenticated', exp: Math.floor(Date.now() / 1000) + 3600 }, SECRET, 'HS256');
    const req = async (method: string, path: string, headers: Record<string, string>, body?: unknown) => {
      const res = await built.app.request(path, { method, headers: { ...headers, ...(body ? { 'content-type': 'application/json' } : {}) }, body: body ? JSON.stringify(body) : undefined });
      return { status: res.status, body: await res.json() as any };
    };
    const one = { authorization: `Bearer ${await tok('u-one')}` };
    const two = { authorization: `Bearer ${await tok('u-two')}` };
    expect((await req('PUT', '/me/mascot', one, LOOK)).status).toBe(200);
    expect((await req('GET', '/me/mascot', one)).body.mascot).toEqual(LOOK);
    expect((await req('GET', '/me/mascot', two)).body.mascot).toBeNull();
    expect((await req('GET', '/me/mascot', { 'x-dev-user': 'demo-g11' })).status).toBe(401);
  });
});
