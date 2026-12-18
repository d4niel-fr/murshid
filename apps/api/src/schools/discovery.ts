import { z } from 'zod';
import { organizerHost, topics, type Listing, type Moment, gst, unavailable } from '@murshid/core/compass';
import type { Api } from '../lib/router';

const name = z.string().trim().min(1).max(110);
const id = z.string().min(1).max(300);
const details = z.string().trim().min(1).max(480);
const date = z.iso.date();
const time = z.number().int().min(0).max(1439);
const link = z
  .string()
  .max(800)
  .refine((value) => !!organizerHost(value));
const base = {
  title: name,
  topic: z.enum(topics),
  details,
  place: name,
  url: z.union([z.literal(''), link]),
};
const snapshot = z.strictObject({
  ...base,
  id,
  titleAr: name.optional(),
  detailsAr: details.optional(),
  placeAr: name.optional(),
  date: date.optional(),
  lastDay: date.optional(),
  start: time.optional(),
  end: time.optional(),
  deadline: date.optional(),
  cutoff: time.optional(),
  until: date.optional(),
  source: z.enum(['guide', 'games', 'club', 'school', 'mun']),
  route: z.enum(['interest', 'check', 'coach', 'organizer', 'roster']),
  publisher: name.optional(),
  reference: link.optional(),
  minAge: z.number().int().min(1).max(99).optional(),
  maxAge: z.number().int().min(1).max(99).optional(),
  minGrade: z.number().int().min(1).max(13).optional(),
});
export const discoveryAction = z.strictObject({
  kind: z.literal('discover'),
  command: z.discriminatedUnion('op', [
    z.strictObject({
      op: z.literal('publish'),
      value: z.strictObject({
        ...base,
        course: id.nullable(),
        date,
        start: time,
        end: time,
        deadline: date,
        seats: z.number().int().min(1).max(10000).nullable(),
      }),
    }),
    z.strictObject({ op: z.literal('close'), id, closed: z.boolean() }),
    z.strictObject({
      op: z.literal('interests'),
      value: z.strictObject({
        topics: z.array(z.enum(topics)).max(topics.length),
        goal: z.string().trim().max(180),
        grade: z.number().int().min(1).max(13).optional(),
      }),
    }),
    z.strictObject({
      op: z.literal('track'),
      item: snapshot,
      status: z.enum(['saved', 'applied', 'hidden']),
    }),
    z.strictObject({
      op: z.literal('prepare'),
      item: snapshot,
      minutes: z.number().int().min(5).max(600),
      lang: z.enum(['en', 'ar']),
    }),
    z.strictObject({ op: z.literal('block'), id, date, start: time, end: time }),
    z.strictObject({ op: z.literal('join'), id, reserve: z.boolean() }),
    z.strictObject({ op: z.enum(['withdraw', 'forget']), id }),
    z.strictObject({
      op: z.literal('experience'),
      id,
      attendedOn: date,
      note: z.string().trim().min(2).max(400),
    }),
  ]),
});

// Public feeds never receive a student identity, location, query string, cookie or token.
// Parse only the fields necessary to present the event. Never request any linked website.
const clean = z
  .string()
  .trim()
  .min(1)
  .max(110)
  .regex(/^[^<>\u0000-\u001f\u202a-\u202e\u2066-\u2069]+$/u);
const hackathon = z.object({
  id: z.string().regex(/^[\w-]{1,70}$/),
  name: clean,
  start: z.iso.datetime(),
  end: z.iso.datetime(),
  website: link,
  city: clean.nullish(),
  countryCode: z.string().nullish(),
  virtual: z.boolean(),
  hybrid: z.boolean().optional(),
});
export function fromHackClub(json: unknown, now: Moment): Listing[] {
  if (!Array.isArray(json)) throw Error('Unexpected events feed');
  const result: Listing[] = [];
  for (const entry of json.slice(0, 600)) {
    const row = hackathon.safeParse(entry);
    if (!row.success) continue;
    const e = row.data;
    // The hosts advertised different dates from these December 2026 feed entries.
    if (/^(www\.)?(nextgenstem\.xyz|cosmohacks\.com)$/i.test(organizerHost(e.website)) && e.start < '2027')
      continue;
    if (!e.virtual && !e.hybrid && e.countryCode !== 'AE') continue;
    const online = e.virtual || e.countryCode !== 'AE';
    const first = gst(new Date(e.start)),
      last = gst(new Date(e.end));
    if (e.end < e.start || first.day < now.day || (first.day === now.day && first.minute <= now.minute))
      continue;
    const game = e.website === 'https://checkpointhacks.org/' && first.day === '2027-01-08';
    result.push({
      source: 'club',
      id: 'club-' + e.id,
      title: e.name,
      topic: 'hackathon',
      publisher: 'Hack Club Hackathons',
      place: online ? 'Online' : e.city || 'UAE',
      placeAr: online ? 'عن بُعد' : e.city || 'الإمارات',
      date: first.day,
      lastDay: last.day,
      ...(first.day === last.day && last.minute > first.minute
        ? { start: first.minute, end: last.minute }
        : {}),
      details: game
        ? 'Build a game for a cause. Free for ages 13–18. Sign up before kickoff.'
        : 'Student hackathon. Check eligibility, time zone and whether applications are still open with the organizer.',
      detailsAr: game
        ? 'صمّم لعبة لقضية تهمك. المشاركة مجانية للأعمار من ١٣ إلى ١٨ عامًا. سجّل قبل البداية.'
        : 'هاكاثون للطلاب. راجع شروط المشاركة والتوقيت وتوفّر التسجيل لدى المنظّم.',
      ...(game ? { minAge: 13, maxAge: 18 } : {}),
      route: game ? 'organizer' : 'check',
      url: e.website,
    });
  }
  return result;
}
const championship = z.object({
  event_id: z.number().int().positive(),
  event_name: clean,
  event_name_ar: clean.nullish(),
  venue_name: clean.nullish(),
  start_date: date,
  end_date: date,
  scheduled_close_date: date.nullish(),
  registeration_close_date: date.nullish(),
  is_registration_open: z.union([z.literal(1), z.literal(true)]),
});
export function fromSchoolGames(html: string, now: Moment): Listing[] {
  const raw = html.match(/<script[^>]*\bid="__NEXT_DATA__"[^>]*>([^<]+)<\/script>/i)?.[1];
  if (!raw) throw Error('Unavailable competition list');
  const groups = JSON.parse(raw)?.props?.pageProps?.event_types;
  if (!Array.isArray(groups)) throw Error('Unexpected competition format');
  const result: Listing[] = [];
  for (const group of groups.slice(0, 4)) {
    if (!Array.isArray(group?.events)) continue;
    for (const candidate of group.events.slice(0, 150)) {
      const row = championship.safeParse(candidate);
      if (!row.success) continue;
      const e = row.data;
      const item: Listing = {
        source: 'games',
        id: 'games-' + e.event_id,
        title: e.event_name,
        titleAr: e.event_name_ar ?? undefined,
        topic: /basketball/i.test(e.event_name) ? 'basketball' : 'sports',
        date: e.start_date,
        lastDay: e.end_date,
        deadline: e.registeration_close_date ?? e.scheduled_close_date ?? undefined,
        route: 'coach',
        publisher: 'Dubai Schools Games',
        place: e.venue_name || 'Dubai',
        placeAr: e.venue_name || 'دبي',
        details:
          'School entry. Check the age group and team requirements, then ask your PE teacher. Places can fill early.',
        detailsAr:
          'المشاركة عن طريق المدرسة. راجع الفئة العمرية وشروط الفريق ثم تواصل مع معلم الرياضة. قد تكتمل الأماكن مبكرًا.',
        url: 'https://dubaischoolsgames.ae/events/' + e.event_id,
      };
      if (e.start_date <= e.end_date && !unavailable(item, now)) result.push(item);
    }
  }
  return result;
}

const conference = z.object({
  '@type': z.literal('EducationEvent'),
  name: clean,
  startDate: date,
  endDate: date,
  url: z.string().regex(/^https:\/\/mymun\.com\/conferences\/[a-z0-9-]{1,120}$/),
  eventStatus: z.literal('https://schema.org/EventScheduled'),
  location: z.object({
    name: clean,
    address: z.object({ addressCountry: z.literal('United Arab Emirates') }),
  }),
});
const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/** The directory's event schema dates the conference. Only the application text
 * on the corresponding public card establishes an open registration window.
 * The schema's priceValidUntil and InStock flags are not application deadlines. */
export function fromMyMun(html: string, now: Moment): Listing[] {
  const raw = html.match(
    /<script\b[^>]*type="application\/ld\+json"[^>]*data-mymun-jsonld[^>]*>([^<]+)<\/script>/i,
  )?.[1];
  if (!raw) throw Error('No conference list');
  const data = JSON.parse(raw)?.['@graph'];
  const rows = Array.isArray(data) && data.find((item) => item?.['@type'] === 'ItemList')?.itemListElement;
  if (!Array.isArray(rows) || !html.includes('<app-conference-card'))
    throw Error('Conference layout changed');
  const cards = new Map<string, string>();
  for (const block of html.split('<app-conference-card').slice(1, 151)) {
    const card = block.split('</app-conference-card>')[0] ?? '';
    const path = card.match(/href="(\/conferences\/[a-z0-9-]+)"/)?.[1];
    if (path) cards.set('https://mymun.com' + path, card.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' '));
  }
  const result: Listing[] = [];
  for (const row of rows.slice(0, 150)) {
    const parsed = conference.safeParse(row?.item);
    if (!parsed.success) continue;
    const event = parsed.data;
    const slug = event.url.split('/').at(-1)!;
    // Direct registration materials showed different dates or earlier cutoffs.
    if (['gmun-v-uae-2026', 'buidmun-2027', 'diamun-2027'].includes(slug)) continue;
    const card = cards.get(event.url) ?? '';
    if (!/high school|all levels/i.test(card) || /applications closed|not open yet/i.test(card)) continue;
    const parts = card.match(/\b(?:(Delegation) )?Applications close ([A-Z][a-z]{2}) (\d{1,2}), (\d{4})\b/i);
    if (!parts) continue;
    const m = months.indexOf(parts[2]!) + 1;
    const deadline = [parts[4], String(m).padStart(2, '0'), parts[3]!.padStart(2, '0')].join('-');
    if (!date.safeParse(deadline).success || deadline > event.startDate || event.endDate < event.startDate)
      continue;
    const group = !!parts[1];
    const listing: Listing = {
      source: 'mun',
      id: 'mun-' + slug,
      topic: 'mun',
      title: event.name,
      publisher: 'mymun',
      date: event.startDate,
      lastDay: event.endDate,
      place: event.location.name,
      deadline,
      route: group ? 'coach' : 'organizer',
      url: event.url,
      ...(/all levels|middle and high school/i.test(card) ? {} : { minGrade: 9 }),
      details: group
        ? 'Delegation entry. Ask your Model UN advisor about joining a team and check the organizer’s fees.'
        : 'Represent a country, debate policy and write resolutions. Check the delegate requirements and fees before applying.',
      detailsAr: group
        ? 'التقديم للوفود. اسأل مشرف نموذج الأمم المتحدة عن الانضمام إلى فريق وراجع رسوم المنظّم.'
        : 'مثّل دولة وناقش السياسات واكتب القرارات. تحقّق من شروط الترشّح والرسوم قبل التقديم.',
    };
    if (!unavailable(listing, now)) result.push(listing);
  }
  return result;
}

const feeds = {
  mun: 'https://mymun.com/conferences/united-arab-emirates',
  club: 'https://hackathons.hackclub.com/api/events/upcoming/',
  games: 'https://dubaischoolsgames.ae/events',
} as const;
type Source = keyof typeof feeds;
type Result = { seen: string; items: Listing[] };
async function readFeed(source: Source, at: Date): Promise<Result> {
  const response = await fetch(feeds[source], {
    redirect: 'error',
    credentials: 'omit',
    signal: AbortSignal.timeout(5000),
    headers: { accept: source === 'club' ? 'application/json' : 'text/html' },
  });
  if (!response.ok || !response.body) throw Error('Source offline');
  const reader = response.body.getReader();
  let body = '',
    size = 0;
  const decoder = new TextDecoder();
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > 2_000_000) throw Error('Oversized public feed');
      body += decoder.decode(value, { stream: true });
    }
    body += decoder.decode();
  } finally {
    await reader.cancel().catch(() => undefined);
  }
  const now = gst(at);
  return {
    seen: at.toISOString(),
    items:
      source === 'club'
        ? fromHackClub(JSON.parse(body), now)
        : source === 'mun'
          ? fromMyMun(body, now)
          : fromSchoolGames(body, now),
  };
}

/** One shared public cache per service instance, plus a CDN cache. Fail independently
 * so a change to one organizer's site doesn't interrupt the student workspace. */
export function registerPublicEvents(api: Api) {
  const cache = new Map<Source, { expires: number; pending: Promise<Result | null> }>();
  function get(key: Source, at: Date) {
    const old = cache.get(key);
    if (old && old.expires > +at) return old.pending;
    const entry = {
      expires: +at + 15 * 60000,
      pending: readFeed(key, at).catch(() => {
        entry.expires = +at + 60000;
        return null;
      }),
    };
    cache.set(key, entry);
    return entry.pending;
  }
  api.route(
    {
      tag: 'manager',
      method: 'get',
      path: '/discovery/events',
      summary: 'Public Model UN conferences, school games and hackathons',
      auth: 'none',
      durable: 'none',
    },
    async (c) => {
      const at = c.get('deps').now();
      const [club, games, mun] = await Promise.all([get('club', at), get('games', at), get('mun', at)]);
      c.header(
        'Cache-Control',
        club && games && mun
          ? 'public, max-age=120, s-maxage=900, stale-while-revalidate=300'
          : 'public, max-age=60, s-maxage=60',
      );
      const active = [...(club?.items ?? []), ...(games?.items ?? []), ...(mun?.items ?? [])].filter(
        (e) => !unavailable(e, gst(at)),
      );
      const unique = new Map(active.map((e) => [e.id, e]));
      return c.json({
        sources: { club: club?.seen ?? null, games: games?.seen ?? null, mun: mun?.seen ?? null },
        items: [...unique.values()].sort((a, b) => a.date!.localeCompare(b.date!)).slice(0, 80),
      });
    },
  );
}
