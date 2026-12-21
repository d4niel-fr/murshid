import { afterEach, describe, it, expect, vi } from 'vitest';
import { readCalendarLink } from './calendar-feed';
import { POST } from '../app/local-calendar/route';
const link = 'webcal://calendar.example.org/secret';
const fixture = 'BEGIN:VCALENDAR\r\nVERSION:2.0\r\nEND:VCALENDAR';
const resolve = async () => [{ address: '93.184.216.34' }];
const ok = async () => ({ body: fixture });
describe('local calendar subscriptions', () => {
  afterEach(() => vi.unstubAllEnvs());
  it('pins verified addresses, validates redirects and returns only calendar contents', async () => {
    const get = vi.fn(async (url: URL, address: string) => {
      expect(url.protocol).toBe('https:');
      expect(address).toBe('93.184.216.34');
      return url.pathname === '/secret' ? { redirect: '/calendar.ics' } : { body: fixture };
    });
    const lookup = vi.fn(resolve);
    expect(await readCalendarLink(link, lookup, get)).toBe(fixture);
    expect(get).toHaveBeenCalledTimes(2);
    expect(lookup).toHaveBeenCalledTimes(2);
  });
  it('rejects unsafe destinations before opening a connection, including mixed DNS and redirects', async () => {
    const get = vi.fn(ok);
    for (const url of [
      'file:///etc/hosts',
      'https://localhost/',
      'http://example.org/test',
      'https://127.0.0.1',
      'https://[::1]/',
      'https://a:b@example.org/',
      'https://example.org:8443/',
    ]) {
      await expect(readCalendarLink(url, resolve, get)).rejects.toThrow();
    }
    for (const address of [
      '127.0.0.1',
      '169.254.169.254',
      '::ffff:10.0.0.2',
      '10.8.1.1',
      '::1',
      'fd01::11',
    ]) {
      await expect(
        readCalendarLink(link, async () => [...(await resolve()), { address }], get),
      ).rejects.toThrow();
    }
    expect(get).not.toHaveBeenCalled();
    const redirect = vi.fn(async () => ({ redirect: 'https://localhost/' }));
    await expect(readCalendarLink(link, resolve, redirect)).rejects.toThrow();
    expect(redirect).toHaveBeenCalledTimes(1);
  });
  it('rejects login pages, oversized responses and loops', async () => {
    for (const body of [
      '<!doctype html>Login',
      'BEGIN:VCALENDAR\n' + 'x'.repeat(3 * 1024 * 1024) + '\nEND:VCALENDAR',
    ]) {
      await expect(readCalendarLink(link, resolve, async () => ({ body }))).rejects.toThrow();
    }
    const loop = vi.fn(async () => ({ redirect: '/loop' }));
    await expect(readCalendarLink(link, resolve, loop)).rejects.toThrow();
    expect(loop).toHaveBeenCalledTimes(4);
  });
  it('limits the route to this local development origin and never echoes private links', async () => {
    const post = (origin: string) =>
      POST(
        new Request('http://localhost:3000/local-calendar', {
          method: 'POST',
          headers: {
            origin,
            host: 'localhost:3000',
            'content-length': '42',
            'content-type': 'application/json',
          },
          body: JSON.stringify({ link: 'https://localhost/not-public' }),
        }),
      );
    const local = 'http://localhost:3000';
    expect((await post(local)).status).toBe(404);
    vi.stubEnv('NODE_ENV', 'development');
    vi.stubEnv('VERCEL', '');
    expect((await post('https://other.example.test')).status).toBe(403);
    const result = await post(local);
    expect(result.status).toBe(422);
    expect(await result.text()).toBe('');
    vi.stubEnv('VERCEL', '1');
    expect((await post(local)).status).toBe(404);
  });
});
