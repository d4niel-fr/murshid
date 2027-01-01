import { openWeek, type Week } from '@/components/judges/week';
import type { Turn, Chart } from '../ConversationModel';
import type { Offer } from '../../plan';
import type { Role, Localise } from '../../Presence';

export type ConversationRecord = {
  id: string;
  revision: number;
  turns: Turn[];
  offer?: Offer;
  saved: boolean;
  estimate: number;
  day: number;
  work: number;
};
export type Shelf = { selected?: string; chats: ConversationRecord[] };
export type Book = { week: Week; shelves: Record<Role, Shelf> };
export const emptyBook = (week = openWeek()): Book => ({
  week,
  shelves: { student: { chats: [] }, teacher: { chats: [] }, admin: { chats: [] } },
});
const key = 'murshid:clay:tab:v3';
export const freshId = () => globalThis.crypto.randomUUID();
export const isMessage = (t: Turn) =>
  !!(t.question || t.messages.length || t.visual || t.pending) && !t.blocked;

// A thread owns its conversation and proposed edits. The calendar belongs to
// the tab. No proposal from an older calendar revision can become actionable.
export const resume = (thread: ConversationRecord | undefined, week: Week) => {
  if (!thread || thread.revision === week.revision) return thread;
  return {
    ...thread,
    revision: week.revision,
    saved: false,
    offer: undefined,
    turns: thread.turns.map((turn) => ({ ...turn, active: false })),
  };
};
export function saveRecord(shelf: Shelf, record: ConversationRecord): Shelf {
  const turns = record.turns.filter((t) => isMessage(t) && !t.pending);
  const rest = shelf.chats.filter((t) => t.id !== record.id);
  if (!turns.length) return { chats: rest };
  const copy = { ...record, turns };
  // Opening a conversation does not make its old answers newer. A new
  // message moves it to the top. Keep repeat labels stable on navigation.
  const prior = shelf.chats.find((r) => r.id === record.id);
  if (
    prior &&
    prior.turns.length === turns.length &&
    prior.turns.at(-1)?.question === turns.at(-1)?.question &&
    prior.turns.at(-1)?.messages === turns.at(-1)?.messages
  ) {
    return { selected: copy.id, chats: shelf.chats.map((r) => (r === prior ? copy : r)) };
  }
  return { selected: copy.id, chats: [copy, ...rest].slice(0, 28) };
}
export const chatName = (r: ConversationRecord, l: Localise) => {
  const first =
    r.turns.find(
      (t) =>
        isMessage(t) &&
        t.question &&
        !/^(?:hi|hey|hello|good (?:morning|afternoon|evening)|مرحبا|أهلا)[!.؟\s]*$/i.test(t.question),
    ) ?? r.turns.find(isMessage);
  const title = first?.question || first?.messages[0] || l('New chat', 'محادثة جديدة');
  if (
    first?.visual?.calendar &&
    /^(?:Show me how my calendar time is split this week\.|اعرض لي توزيع وقتي في التقويم هذا الأسبوع\.)$/.test(
      title,
    )
  )
    return l('My week in numbers', 'أسبوعي بالأرقام');
  if (
    first?.visual?.spec.metric === 'free' &&
    /^(?:Which evenings have the most free time this week\? Show me a chart\.|اعرض لي رسمًا بيانيًا لوقت الفراغ هذا الأسبوع\.)$/.test(
      title,
    )
  )
    return l('Free evenings', 'الأمسيات المتاحة');
  if (
    /^(?:Can you plan 90 minutes for my physics lab report tonight, starting at 6 pm\?|هل يمكنك جدولة تقرير الفيزياء لمدة 90 دقيقة الليلة بدءًا من السادسة مساءً؟)$/.test(
      title,
    )
  )
    return l('Physics lab report', 'تقرير الفيزياء');
  return title.replace(/\s+/g, ' ').trim();
};
export const chartsFor = (chats: ConversationRecord[]) =>
  chats.flatMap((thread) =>
    thread.turns
      .flatMap((turn, index) =>
        turn.visual ? [{ thread: thread.id, index, chart: turn.visual, label: turn.question }] : [],
      )
      .reverse(),
  );
export const chartName = (item: Chart, l: Localise) =>
  item.calendar
    ? l('Calendar breakdown', 'توزيع التقويم')
    : item.spec.kind === 'deadlines'
      ? l('Deadlines', 'التسليمات')
      : item.spec.kind === 'workload'
        ? l('Time by task', 'الوقت حسب المهمة')
        : item.spec.metric === 'free'
          ? l('Free time', 'وقت الفراغ')
          : l('Study hours', 'ساعات الدراسة');

// Restore only this tab. Never sync a history to a user account or localStorage.
// Keep file previews and private browsing usable when storage is unavailable.
export function readTab(store?: Pick<Storage, 'getItem'>): Book {
  try {
    const raw = (store ?? window.sessionStorage).getItem(key);
    if (raw) {
      const value = JSON.parse(raw) as Book;
      if (
        !Number.isInteger(value?.week?.revision) ||
        !value.week.campus?.students?.length ||
        !Array.isArray(value.week.undo)
      )
        return emptyBook();
      for (const role of ['student', 'teacher', 'admin'] as const) {
        const s = value.shelves[role];
        if (
          !Array.isArray(s?.chats) ||
          !s.chats.every(
            (x) =>
              typeof x?.id === 'string' &&
              Array.isArray(x.turns) &&
              x.turns.every((t) => Array.isArray(t?.messages) && !t.blocked && !t.pending),
          )
        )
          return emptyBook();
        for (const r of s.chats)
          for (const t of r.turns)
            if (t.visual?.week.revision === value.week.revision) t.visual.week = value.week;
      }
      return value;
    }
  } catch {
    /* Corrupt data is never required to start the sample. */
  }
  return emptyBook();
}
export function keepTab(book: Book, store?: Pick<Storage, 'setItem' | 'removeItem'>) {
  try {
    const dest = store ?? window.sessionStorage;
    // Clear an obsolete copy before a quota error could restore deleted chats.
    dest.removeItem(key);
    dest.setItem(
      key,
      JSON.stringify(book, (_key, value) => (_key === 'proposal' ? undefined : value)),
    );
    return true;
  } catch {
    return false;
  }
}
export function clearTab(store?: Pick<Storage, 'removeItem'>) {
  try {
    (store ?? window.sessionStorage).removeItem(key);
  } catch {
    /* memory-only session */
  }
}

// Keep repeat questions and charts independently addressable. Give only
// repeated labels a small index, counting from the oldest item in the list.
export function repeatNumbers(labels: string[]): number[] {
  const counts = new Map<string, number>();
  const positions = labels
    .slice()
    .reverse()
    .map((label) => {
      const count = (counts.get(label) ?? 0) + 1;
      counts.set(label, count);
      return count;
    })
    .reverse();
  return positions.map((n, i) => (counts.get(labels[i]) === 1 ? 0 : n));
}
