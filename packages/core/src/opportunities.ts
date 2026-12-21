/** Opportunities are separate from assignments. Only an explicit school entry
 * shares a student ID with the school. All other decisions live in the private journal. */
import type { Actor, Campus, Hold, Journal, Moment } from './compass';
import { allHolds, protectedForCampus } from './routines';

export const topics = [
  'mun',
  'basketball',
  'hackathon',
  'sports',
  'creative',
  'service',
  'science',
  'business',
] as const;
export type Topic = (typeof topics)[number];
export type Interests = { topics: Topic[]; goal: string; grade?: number };
export type Profile = { age?: number; grade?: number; interests: string[]; goals: string[] };
export type Listing = {
  id: string;
  title: string;
  titleAr?: string;
  topic: Topic;
  details: string;
  detailsAr?: string;
  place: string;
  placeAr?: string;
  date?: string;
  lastDay?: string;
  start?: number;
  end?: number;
  deadline?: string;
  cutoff?: number;
  url: string;
  source: 'school' | 'guide' | 'games' | 'club' | 'mun';
  route: 'roster' | 'organizer' | 'coach' | 'interest' | 'check';
  publisher?: string;
  reference?: string;
  minAge?: number;
  maxAge?: number;
  minGrade?: number;
  until?: string;
};
export type SchoolEvent = Pick<Listing, 'title' | 'topic' | 'details' | 'place' | 'url'> & {
  course: string | null;
  date: string;
  start: number;
  end: number;
  deadline: string;
  seats: number | null;
};
export type Posting = SchoolEvent & { id: string; closed: boolean; entries: string[] };
export type SchoolPick = Listing & {
  source: 'school';
  seatsLeft: number | null;
  closed: boolean;
  joined: boolean;
};
export type Progress = 'saved' | 'applied' | 'joined' | 'attended' | 'hidden';
export type RecordItem = {
  item: Listing;
  status: Progress;
  note?: string;
  attendedOn?: string;
  holdId?: string;
  taskId?: string;
};
export type Discovery = { interests?: Interests; history: RecordItem[] };
export type DiscoveryCommand =
  | { op: 'publish'; value: SchoolEvent }
  | { op: 'close'; id: string; closed: boolean }
  | { op: 'interests'; value: Interests }
  | { op: 'track'; status: 'saved' | 'hidden' | 'applied'; item: Listing }
  | { op: 'prepare'; item: Listing; minutes: number; lang: 'en' | 'ar' }
  | { op: 'block'; id: string; date: string; start: number; end: number }
  | { op: 'join'; id: string; reserve: boolean }
  | { op: 'withdraw' | 'forget'; id: string }
  | { op: 'experience'; id: string; note: string; attendedOn: string };

const topicWords: Record<Topic, RegExp> = {
  mun: /\b(?:\w*mun|model (?:un|united nations)|debates?|speaking|law|lawyer|politics|diploma\w*|ambassador|negotiation|oratory|international relations)\b|مناظر|دبلوما|تحدث|إلقاء|الأمم المتحدة|قانون/i,
  basketball: /basketball|hoops|\bnba\b|كرة السلة|كره السله|السلة/i,
  hackathon:
    /\b(?:coding|coders?|code|program\w*|hack\w*|ai|robot\w*|tech\w*|comput\w*|software|dev\w*|app[s]?|engineer\w*|games?|web|machine learning)\b|مبرمج|برمج|هاكاثون|هاكثون|تقني|كمبيوتر|تطبيق|ذكاء اصطناعي|هندسة|روبوت/i,
  sports:
    /\b(?:athlet\w*|sports?|fitness|running|football|soccer|cricket|netball|swim\w*|tennis|wrestl\w*|coach\w*)\b|رياضة|رياضي|القدم|كريكيت|لياقة|سباح/i,
  creative:
    /\b(?:arts?|music\w*|photo\w*|design\w*|creativ\w*|writ\w*|film\w*|piano|draw\w*|paint\w*)\b|فنون|إبداع|تصميم|موسيق|كتابة|تصوير|رسم/i,
  service:
    /\b(?:volunteer\w*|community|service|charit\w*|environment\w*|sustainab\w*|climate|leadership|impact)\b|تطوع|مجتمع|البيئ|قيادة|استدامة/i,
  science:
    /\b(?:scien\w*|stem|math\w*|researc\w*|biolog\w*|chemist\w*|physics|space|medic\w*|doctor|health)\b|علوم|بحث|فيزياء|الفضاء|رياضيات|طب|طبيب/i,
  business:
    /\b(?:business|entrepren\w*|startups?|finance|economics|invest\w*|companies|founder|marketing)\b|مشروع|أعمال|تجار|ريادة|تسويق/i,
};
export function inferTopics(text: string) {
  return topics.filter((t) => topicWords[t].test(text));
}
export function preferences(j: Journal, profile?: Profile): Interests {
  return (
    j.discovery?.interests ?? {
      topics: inferTopics(profile?.interests.join(' ') ?? ''),
      goal: (profile?.goals.join(' · ') ?? '').slice(0, 180),
    }
  );
}
/** Reject links with credentials, non-public literals, disguised hosts or non-HTTPS schemes.
 * Links are only opened by the student. No server fetch ever uses a listing URL. */
export function organizerHost(value: string) {
  if (
    !/^https:\/\/[a-z\d.-]+(?:[/?#]|$)/i.test(value) ||
    value.length > 800 ||
    /[\s\\\u0000-\u001f\u007f]/.test(value)
  )
    return '';
  try {
    const { hostname } = new URL(value);
    if (
      !/^(?:[a-z\d](?:[a-z\d-]{0,61}[a-z\d])?\.)+[a-z]{2,}$/i.test(hostname) ||
      /\.(?:localhost|internal|local|test|example|invalid|home|lan)$/i.test(hostname)
    )
      return '';
    return hostname;
  } catch {
    return '';
  }
}
export function overlaps(item: Listing, h: Pick<Hold, 'date' | 'start' | 'end' | 'weekly'>) {
  if (!item.date || item.start === undefined || item.end === undefined) return false;
  return (
    (h.date === item.date ||
      (h.weekly && item.date > h.date && (Date.parse(item.date) - Date.parse(h.date)) % 604800000 === 0)) &&
    item.start < h.end &&
    item.end > h.start
  );
}
export function started(item: Listing, now: Moment) {
  return (
    !!item.date &&
    (item.date < now.day || (item.date === now.day && item.start !== undefined && item.start <= now.minute))
  );
}
export function ended(item: Listing, now: Moment) {
  const day = item.lastDay ?? item.date;
  return !!day && (day < now.day || (day === now.day && item.end !== undefined && item.end <= now.minute));
}
export function unavailable(item: Listing, now: Moment) {
  return (
    started(item, now) ||
    !!(item.until && item.until < now.day) ||
    !!(
      item.deadline &&
      (item.deadline < now.day ||
        (item.deadline === now.day && item.cutoff !== undefined && now.minute >= item.cutoff))
    ) ||
    ('closed' in item && !!item.closed) ||
    ('seatsLeft' in item && item.seatsLeft === 0)
  );
}
export function eligible(item: Listing, profile?: Profile) {
  if (
    profile?.age &&
    ((item.minAge && profile.age < item.minAge) || (item.maxAge && profile.age > item.maxAge))
  )
    return false;
  return !(profile?.grade && item.minGrade && profile.grade < item.minGrade);
}
export function rankListings(items: Listing[], j: Journal, now: Moment, profile?: Profile) {
  const prefs = preferences(j, profile);
  const goal = inferTopics(prefs.goal);
  const log = new Map(j.discovery?.history.map((h) => [h.item.id, h]));
  const interest = new Set(prefs.topics);
  const protectedTime = allHolds(j);
  const viewer =
    profile?.grade || !prefs.grade ? profile : { interests: [], goals: [], ...profile, grade: prefs.grade };
  return items
    .filter((x) => !unavailable(x, now) && eligible(x, viewer) && !log.has(x.id))
    .map((item) => {
      const related = (list: Topic[]) =>
        list.includes(item.topic) || (item.topic === 'basketball' && list.includes('sports'));
      const byGoal = related(goal),
        byInterest = interest.has(item.topic) || related(prefs.topics);
      const conflict = protectedTime.some((h) => overlaps(item, h));
      const school = item.source === 'school';
      const days = item.deadline ? (Date.parse(item.deadline) - Date.parse(now.day)) / 86400000 : null;
      const score =
        (byInterest ? 60 : 0) +
        (byGoal ? 45 : 0) +
        (school ? 24 : 0) +
        (days !== null && days <= 7 ? 10 : 0) +
        (item.route === 'roster' || item.route === 'organizer' ? 5 : 0) -
        (conflict ? 80 : 0);
      return { item, byGoal, byInterest, conflict, score };
    })
    .sort(
      (a, b) =>
        b.score - a.score ||
        (a.item.deadline ?? a.item.date ?? 'z').localeCompare(b.item.deadline ?? b.item.date ?? 'z') ||
        a.item.title.localeCompare(b.item.title),
    );
}
export type Match = ReturnType<typeof rankListings>[number];

function accessible(c: Campus, p: Posting, a: Actor) {
  if (!p.course) return a.role !== 'teacher';
  return c.courses.some(
    (k) =>
      k.id === p.course &&
      (a.role === 'admin' || (a.role === 'teacher' ? k.teacher === a.id : k.members.includes(a.id))),
  );
}
function roster(c: Campus, p: Posting) {
  const members = p.course ? c.courses.find((k) => k.id === p.course)?.members : null;
  return p.entries.filter((id) => (members ? members.includes(id) : c.students.some((s) => s.id === id)));
}
function schoolListing(p: Posting): Listing {
  const { id, title, topic, details, place, date, start, end, deadline, url } = p;
  return {
    id,
    title,
    topic,
    details,
    place,
    date,
    start,
    end,
    deadline,
    url,
    source: 'school',
    route: url ? 'organizer' : 'roster',
  };
}
export function studentEvents(c: Campus, a: Actor): SchoolPick[] {
  return (c.postings ?? [])
    .filter((p) => accessible(c, p, a))
    .map((p) => ({
      ...schoolListing(p),
      source: 'school',
      joined: p.entries.includes(a.id),
      closed: p.closed,
      seatsLeft: p.seats === null ? null : Math.max(0, p.seats - roster(c, p).length),
    }));
}
export function staffEvents(c: Campus, a: Actor) {
  return (c.postings ?? []).filter((p) => accessible(c, p, a)).map((p) => ({ ...p, entries: roster(c, p) }));
}
export function updateDiscovery(
  c: Campus,
  a: Actor,
  cmd: DiscoveryCommand,
  now: Moment,
  uid: string,
  blank: () => Journal,
) {
  if (a.role !== 'student') {
    if (cmd.op === 'publish') {
      const v = cmd.value;
      const post: Posting = { ...v, id: 'school-' + uid, closed: false, entries: [] };
      if (
        !accessible(c, post, a) ||
        !v.title.trim() ||
        v.start >= v.end ||
        v.deadline < now.day ||
        v.deadline > v.date ||
        started(schoolListing(post), now) ||
        (v.seats !== null && (v.seats < 1 || !!v.url)) ||
        (v.url && !organizerHost(v.url)) ||
        (c.postings?.length ?? 0) >= 1000
      )
        return false;
      (c.postings ??= []).unshift(post);
      return true;
    }
    if (cmd.op !== 'close') return false;
    const p = c.postings?.find((x) => x.id === cmd.id);
    if (!p || !accessible(c, p, a)) return false;
    p.closed = cmd.closed;
    return true;
  }
  if (!c.students.some((s) => s.id === a.id)) return false;
  const j = c.journals[a.id] ?? blank();
  const protectedTime = allHolds(protectedForCampus(c, a.id, now, j));
  const d: Discovery = j.discovery ?? { history: [] };
  const id = 'item' in cmd ? cmd.item.id : 'id' in cmd ? cmd.id : '';
  const old = d.history.find((h) => h.item.id === id);
  const post = c.postings?.find((p) => p.id === id);
  const put = (h: RecordItem) => {
    d.history = [h, ...d.history.filter((x) => x.item.id !== id)];
  };
  const clearPrep = () => {
    if (!old?.taskId || j.finishes.some((f) => f.id === old.taskId)) return;
    j.personal = j.personal.filter((w) => w.id !== old.taskId);
    delete j.effort[old.taskId];
    delete j.progress[old.taskId];
  };
  if (!old && d.history.length >= 300 && (cmd.op === 'track' || cmd.op === 'join' || cmd.op === 'prepare'))
    return false;
  switch (cmd.op) {
    case 'interests':
      d.interests = {
        topics: [...new Set(cmd.value.topics)],
        goal: cmd.value.goal.trim(),
        grade: cmd.value.grade,
      };
      break;
    case 'prepare':
    case 'track': {
      if (old?.status === 'joined' || old?.status === 'attended') return false;
      let item = cmd.item;
      if (post) {
        if (!accessible(c, post, a) || post.closed) return false;
        item = schoolListing(post);
      } else if (
        item.id.startsWith('school-') ||
        item.source === 'school' ||
        item.route === 'roster' ||
        !organizerHost(item.url) ||
        (item.reference && !organizerHost(item.reference))
      )
        return false;
      if (cmd.op === 'prepare') {
        if (
          !item.url ||
          !item.deadline ||
          unavailable(item, now) ||
          old?.status === 'applied' ||
          (old?.taskId && j.personal.some((w) => w.id === old.taskId)) ||
          j.personal.length >= 300 ||
          !Number.isInteger(cmd.minutes) ||
          cmd.minutes < 5 ||
          cmd.minutes > 600
        )
          return false;
        const ar = cmd.lang === 'ar';
        const label = item.route === 'coach' ? (ar ? 'اسأل المدرّب' : 'Ask coach') : ar ? 'التقديم' : 'Apply';
        j.personal.push({
          id: uid,
          title: (label + ' · ' + ((ar && item.titleAr) || item.title)).slice(0, 100),
          minutes: cmd.minutes,
          due: item.deadline,
          by: item.cutoff ?? 1439,
          subject: ar ? 'الفرص' : 'Opportunities',
          url: item.url,
        });
        put({ item, status: 'saved', taskId: uid });
        break;
      }
      if (
        cmd.status === 'applied' &&
        (item.route === 'roster' || item.route === 'interest' || item.route === 'coach')
      )
        return false;
      if (cmd.status !== 'hidden' && unavailable(item, now)) return false;
      if (cmd.status !== 'saved') clearPrep();
      put({ item, status: cmd.status, taskId: cmd.status === 'saved' ? old?.taskId : undefined });
      break;
    }
    case 'join': {
      if (
        !post ||
        post.url ||
        post.closed ||
        !accessible(c, post, a) ||
        post.entries.includes(a.id) ||
        old?.status === 'attended'
      )
        return false;
      const item = schoolListing(post);
      if (unavailable(item, now) || (post.seats !== null && roster(c, post).length >= post.seats))
        return false;
      if (cmd.reserve) {
        if (j.holds.length >= 500 || protectedTime.some((h) => overlaps(item, h))) return false;
        j.holds.push({
          id: uid,
          label: post.title,
          date: post.date,
          start: post.start,
          end: post.end,
          weekly: false,
        });
      }
      post.entries.push(a.id);
      put({ item, status: 'joined', holdId: cmd.reserve ? uid : undefined });
      break;
    }
    case 'block': {
      if (
        !old ||
        !['joined', 'applied'].includes(old.status) ||
        cmd.date < now.day ||
        (cmd.date === now.day && cmd.start <= now.minute) ||
        cmd.start >= cmd.end ||
        (old.item.date && (cmd.date < old.item.date || cmd.date > (old.item.lastDay ?? old.item.date))) ||
        (old.status === 'joined' && (old.item.start !== cmd.start || old.item.end !== cmd.end)) ||
        j.holds.length >= 500 ||
        protectedTime.some(
          (h) =>
            h.id === old.holdId ||
            overlaps({ ...old.item, date: cmd.date, start: cmd.start, end: cmd.end }, h),
        )
      )
        return false;
      j.holds.push({
        id: uid,
        label: old.item.title,
        date: cmd.date,
        start: cmd.start,
        end: cmd.end,
        weekly: false,
      });
      old.holdId = uid;
      break;
    }
    case 'withdraw':
      // Even after a class transfer or a closed signup, a student may take their name off the list.
      if (!post || !post.entries.includes(a.id) || old?.status !== 'joined' || started(old.item, now))
        return false;
      post.entries = post.entries.filter((x) => x !== a.id);
      if (old.holdId) j.holds = j.holds.filter((x) => x.id !== old.holdId);
      put({ item: old.item, status: 'saved' });
      break;
    case 'experience':
      if (
        !old ||
        old.status === 'hidden' ||
        old.item.route === 'interest' ||
        !cmd.note.trim() ||
        cmd.attendedOn > now.day ||
        (old.item.date &&
          (!ended(old.item, now) ||
            cmd.attendedOn < old.item.date ||
            cmd.attendedOn > (old.item.lastDay ?? old.item.date)))
      )
        return false;
      clearPrep();
      put({
        ...old,
        taskId: undefined,
        status: 'attended',
        note: cmd.note.trim(),
        attendedOn: cmd.attendedOn,
      });
      break;
    case 'forget':
      if (!old || (old.status === 'joined' && !ended(old.item, now))) return false;
      clearPrep();
      d.history = d.history.filter((x) => x !== old);
      break;
    default:
      return false;
  }
  j.discovery = d;
  c.journals[a.id] = j;
  return true;
}
