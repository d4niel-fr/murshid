import { useEffect, useState } from 'react';
import {
  allHolds,
  clock,
  ended,
  overlaps,
  plusDay,
  rankListings,
  unavailable,
  type Listing,
  type Match,
  type RecordItem,
  type Student,
  type Topic,
} from '@murshid/core/compass';
import type { L } from './workspace-kit';
import { reviewed } from './organizers';

const words: Record<Topic, [string, string, string, string]> = {
  mun: [
    'Model UN',
    'نموذج الأمم المتحدة',
    'Practise public speaking and negotiating a resolution.',
    'تدرّب على الخطابة والتفاوض لصياغة قرار.',
  ],
  basketball: [
    'Basketball',
    'كرة السلة',
    'Play as a team and build match experience.',
    'اكتسب خبرة المباريات والعمل ضمن فريق.',
  ],
  hackathon: [
    'Hackathons',
    'هاكاثون',
    'Build a prototype you can show in your portfolio.',
    'ابنِ نموذجًا أوليًا يمكنك عرضه ضمن أعمالك.',
  ],
  sports: [
    'Sports',
    'رياضة',
    'Represent your school and practise teamwork under pressure.',
    'مثّل مدرستك وتدرّب على العمل الجماعي تحت الضغط.',
  ],
  creative: [
    'Creative arts',
    'فنون وإبداع',
    'Add an original piece to your portfolio.',
    'أضف عملًا أصليًا إلى ملف إنجازاتك.',
  ],
  service: [
    'Volunteering',
    'التطوّع',
    'Meet a local need and keep a record of your contribution.',
    'ساعد مجتمعك ووثّق مساهمتك.',
  ],
  science: [
    'Science',
    'علوم',
    'Test an idea against a real problem and document the results.',
    'اختبر فكرتك لحل مشكلة حقيقية ووثّق النتائج.',
  ],
  business: [
    'Business',
    'ريادة الأعمال',
    'Pitch an idea and get feedback on your business plan.',
    'اعرض فكرتك واحصل على ملاحظات على خطة مشروعك.',
  ],
};
export const topicName = (topic: Topic, l: L) => l(words[topic][0], words[topic][1]);
export const skill = (topic: Topic, l: L) => l(words[topic][2], words[topic][3]);
export const titleOf = (x: Listing, l: L) => l(x.title, x.titleAr || x.title);
export const placeOf = (x: Listing, l: L) => l(x.place, x.placeAr || x.place);
export const artFor = (topic: Topic) =>
  ({
    mun: 'scope',
    basketball: 'basketball',
    hackathon: 'bag',
    sports: 'run',
    creative: 'notes',
    service: 'pin',
    science: 'scope',
    business: 'cup',
  })[topic];
export const explain = (m: Match, l: L) => {
  const { item: x } = m;
  const how = m.byGoal
    ? l('For your goal', 'لهدفك')
    : m.byInterest
      ? l('Based on your interests', 'من اهتماماتك')
      : x.source === 'school'
        ? l('At your school', 'في مدرستك')
        : l('Worth a look', 'فرصة تستحق الاهتمام');
  return how + ' · ' + topicName(x.topic, l);
};
export function short(day: string, ar: boolean) {
  return new Date(day + 'T00:00Z').toLocaleDateString(ar ? 'ar-AE' : 'en-GB', {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  });
}
export function eventDate(x: Listing, ar: boolean) {
  if (!x.date) return '';
  const e = x.lastDay && x.lastDay !== x.date ? ' – ' + short(x.lastDay, ar) : '';
  const time =
    x.start !== undefined && x.end !== undefined ? ' · ' + clock(x.start) + '–' + clock(x.end) + ' GST' : '';
  return short(x.date, ar) + e + time;
}
export function dueText(x: Listing, l: L, ar: boolean, now: Student['now']) {
  if (unavailable(x, now)) return ended(x, now) ? l('Ended', 'انتهت') : l('Signups closed', 'انتهى التسجيل');
  if (x.deadline) {
    const day =
      x.deadline === now.day
        ? l('today', 'اليوم')
        : x.deadline === plusDay(now.day, 1)
          ? l('tomorrow', 'غدًا')
          : short(x.deadline, ar);
    return (
      l('Apply by ', 'آخر موعد ') + day + (x.cutoff !== undefined ? ' · ' + clock(x.cutoff) + ' GST' : '')
    );
  }
  return x.route === 'interest'
    ? l('Interest only', 'إبداء اهتمام')
    : x.route === 'coach'
      ? l('School entry', 'عن طريق المدرسة')
      : l('Check availability', 'تحقّق من التوفر');
}
type Feed = { items: Listing[]; sources: { club: string | null; games: string | null; mun: string | null } };
const offline: Feed = { items: [], sources: { club: null, games: null, mun: null } };
const unique = (items: Listing[]) => [...new Map(items.map((x) => [x.id, x])).values()];
/** Prefer the host's direct application URL, age limits and localized details.
 * A refreshed conference calendar controls the dates and open/closed status. */
export function listings(feed?: Feed) {
  const manual = reviewed.filter((x) => x.topic !== 'mun' || !feed?.sources.mun);
  const fresh = (feed?.items ?? []).map((x) => {
    if (x.source !== 'mun') return x;
    const guide = reviewed.find((g) => g.url === x.url || g.reference === x.url);
    if (!guide) return x;
    if (x.route === 'coach') return { ...x, id: guide.id };
    return { ...guide, date: x.date, lastDay: x.lastDay, deadline: x.deadline };
  });
  return unique([...manual, ...fresh]);
}
export function useDiscovery(v?: Student) {
  const [live, update] = useState<Feed>();
  const student = !!v;
  useEffect(() => {
    if (!student) return;
    const controller = new AbortController();
    let checked = 0;
    async function refresh() {
      if (document.hidden || Date.now() - checked < 900000) return;
      checked = Date.now();
      try {
        const result = await fetch('/api/discovery/events', {
          credentials: 'omit',
          referrerPolicy: 'no-referrer',
          signal: controller.signal,
        });
        if (!result.ok) throw Error('No events');
        const body = (await result.json()) as Feed;
        if (!Array.isArray(body.items) || !body.sources) throw Error('Invalid events');
        if (!controller.signal.aborted) update(body);
      } catch {
        if (!controller.signal.aborted) {
          checked = Date.now() - 840000;
          update(offline);
        }
      }
    }
    void refresh();
    document.addEventListener('visibilitychange', refresh);
    const timer = setInterval(refresh, 60000);
    return () => {
      controller.abort();
      clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [student]);
  const items = v ? [...v.events, ...listings(live)] : [];
  const ranked = v ? rankListings(items, v.journal, v.now, v.profile) : [];
  const history = (v?.journal.discovery?.history ?? []).map((r) => {
    const current = items.find((x) => x.id === r.item.id);
    return current && r.status !== 'attended' ? { ...r, item: current } : r;
  });
  return { items, ranked, history, sources: live?.sources };
}
export type FeedView = ReturnType<typeof useDiscovery>;
/** An approaching deadline takes precedence over discovery. Suppress collisions
 * on Today but keep those opportunities visible with a warning in Explore. */
export function nextNudge(feed: FeedView, v: Student, l: L, ar: boolean) {
  const end = plusDay(v.now.day, 7);
  const next = feed.history
    .filter(
      (h) =>
        h.status === 'saved' &&
        h.item.deadline &&
        h.item.deadline <= end &&
        !unavailable(h.item, v.now) &&
        !allHolds(v.journal).some((t) => overlaps(h.item, t)) &&
        feed.items.some((x) => x.id === h.item.id),
    )
    .sort((a, b) => a.item.deadline!.localeCompare(b.item.deadline!))[0];
  if (next)
    return {
      item: next.item,
      label: l('Saved', 'محفوظ') + ' · ' + dueText(next.item, l, ar, v.now),
      hint: l('Ready to take the next step?', 'هل أنت مستعد للخطوة التالية؟'),
    };
  const upcoming = feed.history.filter(
    (h) =>
      h.status === 'joined' &&
      h.item.date &&
      h.item.date >= v.now.day &&
      h.item.date <= plusDay(v.now.day, 1) &&
      !ended(h.item, v.now),
  )[0];
  if (upcoming)
    return {
      item: upcoming.item,
      label: l('On the list', 'تم التسجيل') + ' · ' + eventDate(upcoming.item, ar),
      hint: placeOf(upcoming.item, l),
    };
  const done = feed.history.find(
    (h) =>
      ['joined', 'applied'].includes(h.status) &&
      ended(h.item, v.now) &&
      (h.item.lastDay || h.item.date || '') >= plusDay(v.now.day, -7),
  );
  if (done)
    return {
      item: done.item,
      label: l('Did you take part?', 'هل شاركت؟'),
      hint: l('Record your contribution for your CV.', 'وثّق مساهمتك لسيرتك الذاتية.'),
    };
  const m = feed.ranked.find((r) => !r.conflict);
  if (m) return { item: m.item, label: explain(m, l), hint: skill(m.item.topic, l) };
}
export function statusName(s: RecordItem['status'], l: L) {
  return {
    saved: l('Saved', 'محفوظ'),
    applied: l('Applied', 'تم التقديم'),
    joined: l('Registered', 'مسجّل'),
    attended: l('On my CV', 'ضمن سيرتي'),
    hidden: l('Hidden', 'مخفي'),
  }[s];
}
