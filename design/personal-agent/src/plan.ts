import { allHolds, clock, minute, occurs, plusDay, type Hold, type Slot } from '@murshid/core/compass';
import {
  addReport,
  dayLabel,
  editedWeek,
  now,
  student,
  update,
  type Week,
  type Reply,
} from '@/components/judges/week';
import { checkEdit, interpret, type Draft } from '@/components/judges/interpret';
import { studentFacts, type Advice } from '@/components/judges/cloud';

export const dates = Array.from({ length: 7 }, (_, i) => plusDay(now.day, i));
export const calendarDay = (day: string) => Number(day.slice(8));
export const formatDay = (day: string, ar: boolean) =>
  new Intl.DateTimeFormat(ar ? 'ar-AE' : 'en-GB', {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  }).format(new Date(day + 'T12:00:00Z'));
export const time = (m: number, ar = false, suffix = true) => {
  const h = Math.floor(m / 60),
    base = String(h % 12 || 12) + ':' + String(m % 60).padStart(2, '0');
  return suffix ? base + ' ' + (h < 12 ? (ar ? 'ص' : 'am') : ar ? 'م' : 'pm') : base;
};
export const range = (start: number, end: number, ar: boolean) =>
  time(start, ar, start < 720 !== end < 720) + ' – ' + time(end, ar);
export function when(day: string, ar: boolean, at = 1080) {
  if (day === now.day) return at >= 1080 ? (ar ? 'الليلة' : 'Tonight') : ar ? 'اليوم' : 'Today';
  if (day === dates[1]) return ar ? 'غدًا' : 'Tomorrow';
  return dayLabel(day, ar);
}
export const titleFor = (text: string, ar: boolean) =>
  ar
    ? (
        {
          'Physics lab report': 'تقرير مختبر الفيزياء',
          'Robotics club': 'نادي الروبوتات',
          'Practice problems': 'مسائل تدريبية',
          'Family time': 'وقت العائلة',
          Breakfast: 'الفطور',
          Dinner: 'العشاء',
          'School bus': 'حافلة المدرسة',
          Lunch: 'الغداء',
          '10B · Physics': 'الفيزياء · 10B',
        } as Record<string, string>
      )[text] || text
    : text;
// Study time without a due date can move later in this demo week. A real
// deadline (including all school assignments) remains an immutable boundary.
type PersonalWeek = Week & { flexibleTaskIds?: string[] };
export const hasDeadline = (week: PersonalWeek, id: string) => !week.flexibleTaskIds?.includes(id);
export const awaiting = (w: Week) => Boolean(student(w).access.teams && w.campus.work[0]?.recipients);
export const schedule = (w: Week) => editedWeek(w).blocks;

export type EventRun = {
  title: string;
  date: string;
  start: number;
  end: number;
  slots: Slot[];
  task?: string;
  due?: string;
  by?: number;
  removed?: boolean;
  previous?: string;
  source?: 'calendar' | 'class' | 'activity';
};
export function grouped(blocks: Slot[]) {
  const groups: EventRun[] = [];
  for (const block of blocks) {
    const preceding = groups.at(-1);
    if (
      preceding &&
      preceding.task === block.task.id &&
      preceding.date === block.date &&
      block.at - preceding.end <= 5
    ) {
      preceding.end = block.end;
      preceding.slots.push(block);
    } else
      groups.push({
        title: block.task.title,
        task: block.task.id,
        date: block.date,
        start: block.at,
        end: block.end,
        slots: [block],
        due: block.task.due,
        by: block.task.by,
      });
  }
  return groups;
}
export function upcoming(w: Week, day: string, full = false) {
  const holds = allHolds(student(w).journal).filter((h) => occurs(h, day));
  const rows: EventRun[] = holds.map((h) => ({
    title: h.label,
    date: day,
    start: h.start,
    end: h.end,
    slots: [],
    source: h.id.startsWith('lesson:') ? 'class' : 'calendar',
  }));
  return [...rows, ...grouped(schedule(w).filter((s) => s.date === day))]
    .filter((g) => full || day !== now.day || g.end > now.minute)
    .sort((a, b) => a.start - b.start);
}
export function blockDifference(saved: Week, next: Week) {
  const before = grouped(schedule(saved)),
    after = grouped(schedule(next));
  return after.filter(
    (g) =>
      !before.some(
        (o) =>
          o.task === g.task &&
          o.date === g.date &&
          o.start === g.start &&
          o.end === g.end &&
          o.slots.length === g.slots.length,
      ),
  );
}
export type Offer = {
  draft: Draft;
  changes: EventRun[];
  primary: EventRun;
  physicsOnly: boolean;
  invite?: boolean;
  practice?: boolean;
  previousRequest?: string;
};
export function toOffer(saved: Week, draft?: Draft): Offer | undefined {
  if (!draft || saved.revision !== draft.basedOn || editedWeek(draft.week).shortfalls.length > 0) return;
  const orig = student(saved).journal.holds,
    holds = student(draft.week).journal.holds;
  const changes: EventRun[] = [];
  function include(h: Hold, removed = false, prev?: Hold) {
    changes.push({
      date: h.date,
      start: h.start,
      end: h.end,
      title: h.label,
      source: 'activity',
      removed,
      slots: [],
      previous: prev ? prev.date + ' ' + clock(prev.start) + '–' + clock(prev.end) : undefined,
    });
  }
  for (const h of holds) {
    const old = orig.find((p) => p.id === h.id);
    if (!old || old.date !== h.date || old.start !== h.start || old.end !== h.end || old.label !== h.label)
      include(h, false, old);
  }
  for (const h of orig) if (!holds.some((p) => p.id === h.id)) include(h, true);
  changes.push(...blockDifference(saved, draft.week));
  if (!changes.length) return;
  // Include every affected day of each changed task, including unchanged sessions on a split day.
  const ids = new Set(changes.flatMap((g) => (g.task ? [g.task] : [])));
  const complete = changes
    .filter((g) => !g.task)
    .concat(grouped(schedule(draft.week)).filter((g) => g.task && ids.has(g.task)));
  for (const group of complete)
    if (group.task && !hasDeadline(draft.week, group.task)) {
      delete group.due;
      delete group.by;
    }
  return {
    draft,
    changes: complete,
    primary: complete[0],
    physicsOnly: complete.every((g) => g.task === 'lab'),
  };
}

// A suggestion never mutates the committed week. Even an initial import has an inverse.
export function reportOffer(saved: Week, minutes = 90, day?: number, at?: number) {
  const waiting = awaiting(saved);
  if (!waiting && !student(saved).jobs.some((j) => j.id === 'lab')) return;
  if (day === undefined && waiting) {
    const next = addReport(saved, minutes);
    if (next === saved) return;
    const recipients = saved.campus.work[0].recipients;
    if (!recipients) return;
    const week: Week = { ...next, undo: [...saved.undo.slice(-5), { kind: 'undoImport', recipients }] };
    return toOffer(saved, { basedOn: saved.revision, week, label: 'Physics lab report' });
  }
  if (day !== 0 && day !== 1) return;
  const draft = interpret(
    saved,
    {
      kind: 'shift',
      title: 'Physics lab report',
      day,
      start: at === undefined ? '' : clock(at),
      end: '',
      minutes: 0,
      onDay: true,
      exact: at !== undefined,
    },
    false,
    minutes,
  );
  return toOffer(saved, draft);
}
export type Assignment = { minutes: number; day: number };
export function practiceOffer(w: Week, { minutes, day }: Assignment): Offer | undefined {
  if (
    !Number.isInteger(day) ||
    !dates[day] ||
    ![30, 60, 90, 120, 150, 180].includes(minutes) ||
    !student(w).access.teams
  )
    return;
  const draft = checkEdit(
    w,
    {
      kind: 'plan',
      batch: crypto.randomUUID(),
      tasks: [{ title: 'Practice problems', due: dates[day], by: 1439, minutes }],
    },
    'Practice problems',
  );
  if (!draft || (awaiting(w) && !reportOffer(draft.week))) return;
  const o = toOffer(w, draft);
  return o ? { ...o, practice: true } : undefined;
}

// A sample school-calendar invite appears only when there is a genuine conflict.
// Use the same preview and inverse as any other event. Nothing is sent to a school.
export function clubOffer(w: Week): Offer | undefined {
  const s = student(w);
  if (!s.access.calendar || !s.access.teams || s.journal.holds.some((h) => h.label === 'Robotics club'))
    return;
  const original = grouped(schedule(w)).find((g) => g.date === now.day && g.task === 'lab');
  if (!original || original.start !== 1080 || original.end <= 1140) return;
  const draft = checkEdit(
    w,
    {
      kind: 'hold',
      value: { label: 'Robotics club', date: now.day, start: 1050, end: 1140, weekly: false },
    },
    'Robotics club',
  );
  const suggestion = toOffer(w, draft);
  if (!suggestion || suggestion.changes.length !== 2) return;
  const [, lab] = suggestion.changes;
  if (
    lab.task !== 'lab' ||
    lab.start !== 1140 ||
    lab.date !== now.day ||
    lab.end > s.journal.prefs.end ||
    lab.slots.length !== original.slots.length
  )
    return;
  return { ...suggestion, invite: true };
}

// Keep the saved view after undoing a second, related change without
// presenting the previous proposal as a fresh request for approval.
export function savedReport(w: Week): Offer | undefined {
  if (w.undo.at(-1)?.kind !== 'undoImport') return;
  const changes = grouped(schedule(w)).filter((g) => g.task === 'lab');
  if (!changes.length) return;
  return {
    changes,
    primary: changes[0],
    physicsOnly: true,
    draft: { week: w, basedOn: w.revision - 1, label: 'Physics lab report' },
  };
}
export function accept(saved: Week, offer: Offer) {
  if (offer.draft.basedOn !== saved.revision || editedWeek(offer.draft.week).shortfalls.length)
    return saved;
  return offer.draft.week;
}
export const undo = (saved: Week) => update(saved, 'undo');

export function contextFor(saved: Week, offer?: Offer, question?: string) {
  // Never read a private calendar label into a model prompt.
  if (question) return question.slice(0, 260);
  if (offer && !offer.physicsOnly) {
    const prior = offer.previousRequest?.slice(0, 260);
    const current = offer.primary;
    if (!prior || current.removed || offer.invite) return prior;
    // A clarification can be only "until seven". Keep the kind and length
    // of the item already discussed in chat, never its stored name or date.
    const event = current.source === 'activity';
    const duration = event ? current.end - current.start : current.slots[0]?.task.minutes;
    if (!duration) return prior;
    const subject = event ? 'calendar event' : 'study task';
    const brief = `Current chat item: one ${subject}, ${duration} minutes.`;
    const context = brief + ' Last message: ' + prior;
    return context.length <= 260 ? context : prior;
  }
  const awaitingApproval = offer?.draft.basedOn === saved.revision && offer.physicsOnly;
  const blocks = schedule(awaitingApproval ? offer.draft.week : saved).filter((s) => s.task.id === 'lab');
  if (!blocks.length) return;
  const first = blocks[0],
    last = blocks.at(-1)!;
  if (first.date !== last.date) return;
  return (
    'Current invitation in chat: Physics lab report, ' +
    blocks.reduce((m, b) => m + b.end - b.at, 0) +
    ' minutes. ' +
    dayLabel(first.date, false) +
    ' ' +
    clock(first.at) +
    '–' +
    clock(last.end) +
    '. ' +
    (awaitingApproval ? 'Awaiting approval.' : 'Already scheduled.')
  );
}

// The scheduling endpoint accepts only committed facts (preview = 0).
// A visible proposal can be referred to separately as conversation context.
export function studentQuery(w: Week, message: string, ar: boolean, offer?: Offer, prior?: string) {
  return {
    role: 'student' as const,
    message,
    ar,
    schedule: true,
    facts: studentFacts(w, false),
    previous: contextFor(w, offer, prior),
  };
}

const spokenHours = 'one two three four five six seven eight nine ten eleven twelve'.split(' ');

// A spoken range can describe a commitment without asking us to add a
// second event. Use the end only for a clear request to move the report
// after that same commitment. Keep ambiguous and overnight ranges out.
function afterCommitment(s: string) {
  const parts = s.match(
    /^(?:i've got|i have|i'm at|i'll be at|i am at) ([a-z][a-z' -]{0,46}) from ([a-z]+|\d{1,2})(?::(\d{2}))?\s*(pm)? (?:to|until|till) ([a-z]+|\d{1,2})(?::(\d{2}))?\s*(pm)?(?: (tonight|today|tomorrow))?[.!?, ]+(?:(?:can|could|would) (?:we|you|i) |please )?(?:move|shift|reschedule|start|begin) (?:(?:my |the )?(?:physics(?: lab)?(?: report)?|lab report|report|it) )?after (that|it|[a-z][a-z' -]{0,46})[.!?]*$/,
  );
  if (!parts) return;
  const [, event, h1, m1, pm1, h2, m2, pm2, day, reference] = parts;
  if (!['it', 'that'].includes(reference) && reference !== event && !event.endsWith(' ' + reference))
    return;
  if (/\b(?:today|tomorrow|tonight|next|yesterday|instead|except|no|won't|skip)\b/.test(event)) return;
  function pmTime(h: string, m: string | undefined, pm: string | undefined) {
    const hour = Number(h) || spokenHours.indexOf(h) + 1;
    const minute = Number(m ?? 0);
    if (hour < 1 || hour > 23 || minute > 59 || (hour > 12 && pm)) return;
    if (hour <= 12 && !pm && day !== 'tonight') return;
    return (hour < 12 ? hour + 12 : hour) * 60 + minute;
  }
  const start = pmTime(h1, m1, pm1 || pm2);
  const end = pmTime(h2, m2, pm2);
  if (start === undefined || end === undefined || start >= end) return;
  return { index: day === 'tomorrow' ? 1 : day ? 0 : undefined, end };
}

// An offline correction can reuse an explicit time only when the report is the active subject.
export function simpleShift(saved: Week, query: string, minutes: number, active?: Offer) {
  if (active && !active.physicsOnly) return;
  if (!active && !student(saved).jobs.some((j) => j.id === 'lab')) return;
  // Speech recognition can spell out the hour. The same explicit day,
  // AM/PM and study-window checks below still apply.
  const s = query
    .trim()
    .toLowerCase()
    .replace(/[’]/g, "'")
    .replace(/\b([ap])\.m\./g, '$1m')
    .replace(/\b[a-z]+(?= (?:tonight|today|tomorrow|pm|am)\b)/g, (word) => {
      const hour = spokenHours.indexOf(word) + 1;
      return hour ? String(hour) : word;
    });
  if (
    /\b(don't|cannot|can't|not|never|instead of|no longer|cancel|remove|by|before|next week|due|earlier)\b/.test(
      s,
    )
  )
    return;
  const span = afterCommitment(s);
  const subjectDay = () =>
    dates.indexOf(active?.primary.date ?? schedule(saved).find((v) => v.task.id === 'lab')?.date ?? '');
  if (span) return reportOffer(saved, minutes, span.index ?? subjectDay(), span.end);
  const m = s.match(
    /^(?:(?:i've got|i have|i'm at|i'll be at|i am at) [^.,!?\d]{1,55} (?:until|till) |(?:can|could) (?:we|i) (?:start|do it|begin) (?:at |after )?|(?:start|move|shift|try|reschedule) (?:(?:my |the )?(?:report|physics(?: lab)? report|lab report|it) )?(?:to |at |after )?)(?:(tonight|tomorrow|today) (?:at )?)?(\d{1,2})(?::(\d\d))?\s*(pm|am)?(?: (tonight|tomorrow|today)(?: evening)?)?[.!? ]*(?:can we start after that\??)?$/,
  );
  if (!m) return;
  const day = m[1] || m[5],
    clockHour = Number(m[2]),
    mins = Number(m[3] || 0);
  if (mins > 59 || clockHour > 23 || clockHour < 1 || m[4] === 'am' || (clockHour > 12 && m[4])) return;
  if (!m[4] && clockHour < 12 && day !== 'tonight') return;
  const hr = clockHour < 12 ? clockHour + 12 : clockHour;
  const index = day === 'tomorrow' ? 1 : day ? 0 : subjectDay();
  return reportOffer(saved, minutes, index, hr * 60 + mins);
}
// Validate the model output with the same schema and conflict checks as
// the judges app. Only explicit "on Friday" work with no deadline gets
// a week-long planning horizon. This is never used to extend schoolwork.
export function modelDraft(
  saved: Week,
  raw: unknown,
  ar: boolean,
  minutes: number,
  active?: Offer,
  message = '',
) {
  if (!raw || typeof raw !== 'object') return;
  const item = raw as Record<string, unknown>;
  // Asking to plan the assigned report can arrive as a new task. Keep the
  // Teams identity, due date and undoImport action for that one known job.
  if (
    item.kind === 'task' &&
    typeof item.title === 'string' &&
    /^(?:(?:my |the )?physics(?: lab)? report|lab report|تقرير (?:مختبر )?الفيزياء)$/i.test(
      item.title.trim(),
    ) &&
    (awaiting(saved) || student(saved).jobs.some((job) => job.id === 'lab')) &&
    !/\b(?:new|another|second|additional|extra|separate)\b|اخر|جديد|آخر|إضافي/i.test(message)
  ) {
    if (
      typeof item.minutes !== 'number' ||
      !Number.isInteger(item.minutes) ||
      item.minutes < 5 ||
      item.minutes > 600
    )
      return;
    // An explicit day later than the submission cannot silently extend it.
    const duration = awaiting(saved) ? item.minutes : minutes;
    return interpret(saved, { ...item, kind: 'shift', title: 'Physics lab report' }, ar, duration);
  }
  const pending = active?.draft.basedOn === saved.revision && !active.physicsOnly && active.primary.task;
  const focused = active?.primary;
  const correction =
    /\b(move|shift|reschedule|instead|actually|change|switch|make it|make that)\b|انقل|غيّر|بدل|تغيير|ننقل|مكان/i.test(
      message,
    );
  // Moving a calendar block must not turn it into study sessions with
  // breaks, even if the provider describes the activity as a new task.
  // Rebuild pending additions from the saved week so Undo is still one step.
  if (
    active &&
    focused?.source === 'activity' &&
    !focused.removed &&
    !active.invite &&
    (correction || item.kind === 'move_event' || (item.kind === 'shift' && item.title === '')) &&
    typeof item.title === 'string' &&
    (!item.title || item.title.trim().toLowerCase() === focused.title.trim().toLowerCase()) &&
    typeof item.start === 'string' &&
    item.start &&
    (item.kind === 'move_event' ||
      item.kind === 'block' ||
      (item.kind === 'shift' && item.end === '') ||
      (item.kind === 'task' &&
        item.onDay === true &&
        item.end === '' &&
        item.minutes === focused.end - focused.start))
  ) {
    const adding = active.draft.basedOn === saved.revision && !focused.previous;
    if (!adding && active.draft.basedOn !== saved.revision && active.draft.week.revision !== saved.revision)
      return;
    return interpret(
      saved,
      {
        ...item,
        kind: adding ? 'block' : 'move_event',
        title: focused.title,
        end: item.end === '' ? clock(minute(item.start) + focused.end - focused.start) : item.end,
      },
      ar,
    );
  }
  // A follow-up such as “move it to Saturday” may repeat the whole
  // original task. Resolve it to a move only for an unambiguous live
  // subject. Never duplicate the work, extend a due date or change effort.
  if (
    focused?.task &&
    active &&
    !active.physicsOnly &&
    !active.invite &&
    typeof item.title === 'string' &&
    item.title.trim().toLowerCase() === focused.title.trim().toLowerCase() &&
    item.end === '' &&
    !student(saved).journal.holds.some((h) => h.label.toLowerCase() === focused.title.toLowerCase()) &&
    correction &&
    (item.kind === 'move_event' ||
      (item.kind === 'task' && item.onDay === true && item.minutes === focused.slots[0]?.task.minutes))
  ) {
    return modelDraft(saved, { ...item, kind: 'shift', minutes: 0 }, ar, minutes, active, message);
  }
  const shift =
    item.kind === 'shift' &&
    focused?.task &&
    !active?.physicsOnly &&
    (item.title === '' ||
      (typeof item.title === 'string' &&
        focused.title.toLowerCase().includes(item.title.trim().toLowerCase())));
  if (shift && active) {
    const base = pending ? active.draft.week : saved;
    const moved = interpret(base, { ...item, title: focused.title }, ar, minutes);
    if (!pending) return moved;
    const insertion = base.undo.at(-1);
    // A revised draft of an unconfirmed personal task still has one Undo.
    if (
      !moved ||
      insertion?.kind !== 'undoPlan' ||
      !focused.task?.startsWith('plan:' + insertion.batch + ':')
    )
      return;
    return { ...moved, basedOn: saved.revision, week: { ...moved.week, undo: base.undo } };
  }
  const checked = interpret(saved, raw, ar, minutes);
  if (!checked || item.kind !== 'task' || item.onDay !== true || item.end !== '') return checked;
  const after = student(checked.week);
  const job = after.journal.personal.find(
    (j) => !student(saved).journal.personal.some((p) => p.id === j.id),
  );
  const window = job && after.journal.timing?.[job.id];
  if (!job || !window) return checked;
  const batch = crypto.randomUUID();
  const rebuilt = checkEdit(
    saved,
    {
      kind: 'plan',
      batch,
      tasks: [{ title: job.title, minutes: job.minutes, due: dates[6], by: 1439, window }],
    },
    checked.label,
  );
  if (!rebuilt) return;
  const task = 'plan:' + batch + ':0';
  const first = schedule(rebuilt.week).find((b) => b.task.id === task);
  if (!first || first.date !== window.date || (item.exact && first.at !== window.from)) return;
  const previous = (saved as PersonalWeek).flexibleTaskIds ?? [];
  const week: PersonalWeek = {
    ...rebuilt.week,
    flexibleTaskIds: [...previous.filter((id) => student(saved).jobs.some((t) => t.id === id)), task],
  };
  return { ...rebuilt, week };
}

export function resolveReply(
  saved: Week,
  advice: Advice,
  local: Reply,
  q: string,
  ar: boolean,
  minutes: number,
  active?: Offer,
) {
  const blocked = advice.source === 'safety' || local.safety || local.intent === 'integrity';
  if (blocked) return { answer: advice.source === 'safety' ? advice.text : local.text, blocked: true };
  const offline = advice.source !== 'model';
  const draft = offline
    ? local.edit && checkEdit(saved, local.edit, local.text)
    : advice.proposal
      ? modelDraft(saved, advice.proposal, ar, minutes, active, q)
      : undefined;
  const shift = offline ? simpleShift(saved, q, minutes, active) : undefined;
  const offer = shift ?? toOffer(saved, draft);
  if (!offer) {
    if (offline ? local.edit : advice.proposal)
      return {
        answer: ar
          ? 'لم أجد وقتًا يناسب هذا التغيير ضمن ساعات الدراسة وقبل التسليم. جرّب وقتًا آخر. لم يتغيّر تقويمك.'
          : 'That change doesn’t fit your saved week. Try another time or a shorter session. Your calendar hasn’t changed.',
        rejected: true,
      };
    return { answer: offline ? local.text : advice.text };
  }
  if (!offline && !offer.physicsOnly) offer.previousRequest = q;
  const first = offer.primary,
    last = offer.changes.at(-1)!;
  if (offer.physicsOnly && offer.changes.length === 1) {
    const start = time(first.start, ar, false),
      end = time(last.end, ar);
    const answer = ar
      ? 'يمكنك البدء ' +
        when(first.date, true, first.start) +
        ' الساعة ' +
        start +
        ' والانتهاء بحلول ' +
        end +
        '. هل يناسبك؟'
      : 'You can start ' +
        when(first.date, false, first.start).toLowerCase() +
        ' at ' +
        start +
        ' and finish by ' +
        end +
        '. Does that work?';
    return { offer, answer };
  }
  if (offer.physicsOnly)
    return {
      offer,
      answer: ar
        ? 'يمكنني تقسيم عملك إلى عدة فترات قبل موعد التسليم. هل تناسبك هذه المواعيد؟'
        : 'The full report won’t fit in one sitting. Here’s how to split it before the deadline.',
    };
  if (first.task && offer.changes.length === 1) {
    const start = time(first.start, ar, false),
      end = time(first.end, ar);
    const answer = ar
      ? 'يمكنك تخصيص وقت لـ' +
        titleFor(first.title, true) +
        ' ' +
        when(first.date, true, first.start) +
        ' من ' +
        start +
        ' حتى ' +
        end +
        '. هل يناسبك؟'
      : first.title +
        ' would fit ' +
        (dates.indexOf(first.date) < 2
          ? when(first.date, false, first.start).toLowerCase()
          : 'on ' + dayLabel(first.date, false)) +
        ' from ' +
        start +
        ' to ' +
        end +
        '. Does that work?';
    return { offer, answer };
  }
  const moved = offer.changes.find((g) => g.task === 'lab');
  const answer = moved
    ? ar
      ? 'سينتقل تقرير الفيزياء إلى ' +
        when(moved.date, true) +
        ' الساعة ' +
        time(moved.start, true) +
        '. راجع التغييرات أولاً.'
      : 'That moves physics to ' +
        time(moved.start) +
        ' ' +
        when(moved.date, false, moved.start).toLowerCase() +
        '. Here’s how the two fit together.'
    : first.removed
      ? ar
        ? 'أزيل هذا الموعد من أسبوعك؟'
        : 'Remove this event from your week?'
      : first.source
        ? ar
          ? 'هل يناسبك هذا التغيير في التقويم؟'
          : 'Here’s the calendar change. Does that look right?'
        : ar
          ? 'وجدت وقتًا يناسب موعد التسليم. راجع الفترات قبل إضافتها.'
          : 'I found time before the deadline. Here’s where the work would fit.';
  return { offer, answer };
}
