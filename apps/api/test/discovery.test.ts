import { afterEach, expect, it, vi } from 'vitest';
import { fromHackClub, fromSchoolGames, fromMyMun } from '../src/schools/discovery';
import { createSeededApp } from '../src/app';

const now = { day: '2026-12-18', minute: 120 };
const hack = {
  id: 'abc',
  name: 'Coding Jam',
  website: 'https://hackclub.com/',
  start: '2026-12-20T20:30:00.000Z',
  end: '2026-12-20T22:00:00.000Z',
  virtual: true,
  countryCode: null,
};
const game = {
  event_id: 100,
  event_name: 'Basketball',
  event_name_ar: 'كرة السلة',
  start_date: '2027-01-11',
  end_date: '2027-01-13',
  scheduled_close_date: '2027-01-04',
  is_registration_open: 1,
};
function html(events: unknown[]) {
  return (
    '<html><script id="__NEXT_DATA__" type="application/json">' +
    JSON.stringify({ props: { pageProps: { event_types: [{ events }] } } }) +
    '</script></html>'
  );
}
function directory(status = 'Applications close Jan 3, 2027', id = 'our-model-un-2027') {
  const item = {
    '@type': 'EducationEvent',
    eventStatus: 'https://schema.org/EventScheduled',
    name: 'School MUN',
    url: 'https://mymun.com/conferences/' + id,
    startDate: '2027-01-10',
    endDate: '2027-01-11',
    location: { name: 'Dubai', address: { addressCountry: 'United Arab Emirates' } },
    offers: { availability: 'https://schema.org/InStock', priceValidUntil: '2027-01-10' },
  };
  return (
    '<script type="application/ld+json" data-mymun-jsonld>' +
    JSON.stringify({ '@graph': [{ '@type': 'ItemList', itemListElement: [{ item }] }] }) +
    '</script>' +
    '<app-conference-card><a href="/conferences/' +
    id +
    '">School MUN</a><span>' +
    status +
    '</span> High school and university</app-conference-card>'
  );
}
afterEach(() => vi.unstubAllGlobals());
it('reads public application deadlines and ignores closed, conflicting and university-only conferences', () => {
  expect(fromMyMun(directory(), now)[0]).toMatchObject({
    deadline: '2027-01-03',
    route: 'organizer',
    minGrade: 9,
  });
  expect(fromMyMun(directory('Delegation applications close Jan 8, 2027'), now)[0]?.route).toBe('coach');
  for (const data of [
    directory('Applications closed'),
    directory('Not open yet'),
    directory('Applications close Dec 2, 2026'),
    directory('Applications close Jan 8, 2027', 'buidmun-2027'),
    directory().replace('High school and university', 'University students'),
  ])
    expect(fromMyMun(data, now)).toEqual([]);
  expect(() => fromMyMun('<p>offline</p>', now)).toThrow();
});
it('keeps upcoming UAE or online hackathons in Gulf time and strips data that is not part of a listing', () => {
  const raw = [
    { ...hack, secret: 'not used' },
    { ...hack, id: 'uae', virtual: false, countryCode: 'AE', city: 'Abu Dhabi' },
    { ...hack, id: 'off', virtual: false, countryCode: 'US' },
    { ...hack, id: 'bad', name: '<b>Hi</b>' },
    { ...hack, website: 'data:text/plain,bad' },
    { ...hack, id: 'past', start: '2026-12-17T21:00:00.000Z' },
    { ...hack, id: 'broken', end: '2026-12-20T20:20:00.000Z' },
  ];
  const result = fromHackClub(raw, now);
  expect(result.map((x) => x.id)).toEqual(['club-abc', 'club-uae']);
  expect(result[0]).toMatchObject({
    date: '2026-12-21',
    start: 30,
    end: 120,
    route: 'check',
    place: 'Online',
  });
  expect(result[1]?.place).toBe('Abu Dhabi');
  expect(JSON.stringify(result)).not.toContain('secret');
  expect(() => fromHackClub({}, now)).toThrow();
});
it('uses only upcoming open school events, off-site links are reconstructed from the public ID', () => {
  const result = fromSchoolGames(
    html([
      { ...game, website: 'https://other.ae' },
      { ...game, is_registration_open: 0 },
      { ...game, scheduled_close_date: '2026-12-17' },
      { ...game, event_id: '../other' },
      { ...game, start_date: '2027-02-01' },
    ]),
    now,
  );
  expect(result).toHaveLength(1);
  expect(result[0]).toMatchObject({
    titleAr: 'كرة السلة',
    topic: 'basketball',
    deadline: game.scheduled_close_date,
    url: 'https://dubaischoolsgames.ae/events/100',
    route: 'coach',
  });
  expect(() => fromSchoolGames('<html/>', now)).toThrow();
});
it('uses fixed public origins only, shares lookups and recovers a failed feed without forwarding viewer inputs', async () => {
  let time = Date.parse('2026-12-18T09:00Z'),
    offline = true;
  const { app } = await createSeededApp({ seed: false, rateLimit: false, now: () => new Date(time) });
  const read = vi.fn(async (url: string, init: RequestInit) => {
    expect(init.redirect).toBe('error');
    expect(init.credentials).toBe('omit');
    return url.includes('mymun')
      ? new Response(directory())
      : url.includes('hackclub')
        ? new Response(offline ? 'broken' : JSON.stringify([hack]))
        : new Response(html([game, game]));
  });
  vi.stubGlobal('fetch', read);
  const request = () =>
    app.request('/discovery/events?goal=private-interest', {
      headers: { authorization: 'Bearer private-session', cookie: 'secret=private-cookie' },
    });
  const responses = await Promise.all([request(), request()]);
  const [a, b] = await Promise.all(responses.map((r) => r.json()));
  expect(a).toEqual(b);
  expect(a.items).toHaveLength(2);
  expect(a.sources.club).toBeNull();
  expect(read).toHaveBeenCalledTimes(3);
  expect(read.mock.calls.map(([url]) => url).sort()).toEqual([
    'https://dubaischoolsgames.ae/events',
    'https://hackathons.hackclub.com/api/events/upcoming/',
    'https://mymun.com/conferences/united-arab-emirates',
  ]);
  expect(JSON.stringify(read.mock.calls)).not.toMatch(/private-|secret/);
  offline = false;
  time += 65000;
  const refreshed = await request();
  expect((await refreshed.json()).items).toHaveLength(3);
  expect(read).toHaveBeenCalledTimes(4);
  expect(refreshed.headers.get('cache-control')).toMatch(/public/);
});
