import {
  civilDay,
  clock,
  plusDay,
  weekday,
  type Priority,
  type Student,
  type Work,
} from '@murshid/core/compass';
import { clockValue, mentionedDay, normalizeText } from './events';
import { dayName } from './day';
import type { Suggestion } from './student-intent';

export const patterns = ['once', 'daily', 'weekdays', 'weekly', 'alternate', 'custom'] as const;
export type Pattern = (typeof patterns)[number];
export type RoutineDraft = {
  title: string;
  first: string;
  pattern: Pattern;
  minutes?: number;
  by?: number;
  picked: number[];
  end?: string;
  priority?: Priority;
};

const dayNames = [
  /monday|(?:ال)?اثنين|الإثنين/,
  /tuesday|ثلاثاء/,
  /wednesday|أربعاء|اربعاء/,
  /thursday|خميس/,
  /friday|جمعة/,
  /saturday|سبت/,
  /sunday|أحد|الاحد/,
];
const duration = /(?:for\s+|لمدة\s+)?(\d{1,3})[\s-]*(?:minutes?|mins?|دقائق|دقيقة)(?:\s+of\b)?/i;
const recurrence =
  /\b(?:every|daily|weekly|biweekly|fortnightly|repeating|recurring)\b|كل |يوميا|أسبوعيا|متكررة/i;

// Create an editable form, never a recurring calendar block or one-off AI task.
// Unspecified times, durations and the last date remain visible before review.
export function routineRequest(v: Student, raw: string, ar: boolean, open: Work[]): Suggestion | undefined {
  const s = normalizeText(raw);
  if (!recurrence.test(s)) return;
  const l = (en: string, arabic: string) => (ar ? arabic : en);
  if (/^(?:show|list|what|when|اعرض|متى|ما )/.test(s) && /recurring|repeating|متكررة/.test(s)) {
    const group = new Set<string>();
    const lines: string[] = [];
    for (const w of open) {
      const id = w.series?.id ?? (w.recurring ? w.sourceId + ':' + w.title : undefined);
      if (!id || group.has(id)) continue;
      group.add(id);
      lines.push(w.title + ' · ' + dayName(w.due, v.now.day, ar) + ' · ' + clock(w.by));
    }
    return {
      text: lines.length
        ? l('Next deadlines', 'مواعيد التسليم القادمة') + '\n' + lines.slice(0, 8).join('\n')
        : l('No repeating work in the next 31 days.', 'لا توجد مهام متكررة خلال ٣١ يومًا.'),
    };
  }
  const command =
    /^(?:(?:can|could|would) you (?:please )?|please )?(?:add|schedule|create|plan|repeat|i need to|أضف|اضف|جدول|كرر)\s+/i;
  if (!command.test(s) || /\b(don't|do not|never|not)\b|لا تضف/.test(s)) return;
  if (
    !duration.test(s) &&
    !/\b(task|homework|work|assignment|review|study|reading|revision|practice questions|flashcards)\b|واجب|مراجعة|مهمة/.test(
      s,
    )
  )
    return;
  if (/\b(?:every (?:month|year|hour|\d+)s?|monthly|yearly)\b|كل شهر|كل سنة/.test(s))
    return {
      text: l(
        'Choose daily, weekly, alternate weeks or specific weekdays in Add task.',
        'اختر تكرارًا يوميًا أو أسبوعيًا أو كل أسبوعين أو أيامًا محددة من «إضافة مهمة».',
      ),
    };
  const parsed = raw
    .trim()
    .replace(/[٠-٩]/g, (c) => String(c.charCodeAt(0) - 1632))
    .replace(/[ً-ْ]/g, '');
  const title = parsed
    .replace(command, '')
    .split(recurrence)[0]
    .replace(duration, ' ')
    .replace(/^(?:an?\s+)?(?:new\s+)?(?:(?:high|low|medium)[ -]priority\s+)?(?:task(?: called)?\s+)?/i, '')
    .replace(/\s+/g, ' ')
    .replace(/[,.،\s-]+$/, '')
    .trim()
    .slice(0, 100);
  const minutes = Number(s.match(duration)?.[1]) || undefined;
  const time = s.match(
    /(?:by|at|due|الساعة)\s*(\d{1,2})(?::(\d{2}))?\s*(am|pm|صباحا?|مساء|ص|م)?(?=$|[\s?.،,])/,
  );
  const by = time ? clockValue(time[1], time[2], time[3], /morning|صباح/.test(s)) : undefined;
  const weekdays = /weekdays?|monday to friday|أيام الدراسة|أيام الأسبوع/.test(s);
  const daily = /daily|every day|كل يوم(?: |$)|يوميا/.test(s);
  const alternate = /every (?:other|two)|biweekly|fortnightly|كل أسبوعين/.test(s);
  const rule = s.split(/\b(?:until|through|starting|from)\b|حتى|ابتداء/)[0];
  const picked = dayNames.flatMap((name, i) => (name.test(rule) ? [i + 1] : []));
  if (alternate && picked.length > 1)
    return {
      text: l(
        'Choose a single weekday for an alternating series in Add task.',
        'اختر يومًا واحدًا للتكرار كل أسبوعين من «إضافة مهمة».',
      ),
    };
  const pattern: Pattern = weekdays
    ? 'weekdays'
    : daily
      ? 'daily'
      : alternate
        ? 'alternate'
        : picked.length > 1
          ? 'custom'
          : 'weekly';
  const dates = weekdays ? [1, 2, 3, 4, 5] : daily ? [] : picked;
  const start = s.match(/(?:starting|from|ابتداء من)\s+(.+)/)?.[1]?.split(/until|through|حتى/)[0];
  const explicit = start && mentionedDay(start, v.now);
  let first = explicit || v.now.day;
  for (let i = 0; i < 8; i++) {
    if (
      (!dates.length || dates.includes(weekday(first))) &&
      (first > v.now.day || (first === v.now.day && (by ?? 1200) > v.now.minute))
    )
      break;
    first = plusDay(first, 1);
  }
  const until = s.match(/(?:until|through|حتى)\s+(\d{4}-\d\d-\d\d)/)?.[1];
  const weeks = Number(s.match(/(?:for|لمدة)\s+(\d{1,2})\s*(?:weeks?|أسابيع)/)?.[1]);
  const end =
    until && civilDay(until) ? until : weeks > 0 && weeks <= 52 ? plusDay(first, weeks * 7 - 1) : undefined;
  const priority: Priority | undefined = /asap|urgent|عاجل/.test(s)
    ? 'asap'
    : /high[ -]priority|أولوية عالية/.test(s)
      ? 'high'
      : /low[ -]priority|أولوية منخفضة/.test(s)
        ? 'low'
        : undefined;
  return {
    text: l(
      'Check the first deadline, repeat days and last date. Nothing has been added yet.',
      'راجع أول موعد وأيام التكرار والتاريخ الأخير. لم تُضف أي مهمة بعد.',
    ),
    routine: {
      title,
      pattern,
      first,
      end,
      picked,
      minutes,
      by: Number.isFinite(by) ? by : undefined,
      priority,
    },
  };
}
