import {
  allHolds,
  arrange,
  clock,
  occurs,
  plusDay,
  type Hold,
  type Moment,
  type PlanAction,
  type Student,
  type StudyWindow,
  type Work,
} from '@murshid/core/compass';
import { isPlanLookup, isStartHelp } from '../../lib/manager-ai';
import { studentSafety, unsafeResponse } from '../../lib/student-safety';
import { clockValue, mentionedDay, normalizeText, readEvent } from './events';
import { answerFromPlan, dayFacts, dayName, lighterOption, remaining, type Question } from './day';
import { priorityRequest } from './priority';
import { routineRequest, type RoutineDraft } from './routine-request';
import { calendarQuestion } from './calendar-questions';
import { eventFields, schedulePreview, parsePlan, type Proposal } from './proposals';

type Option = { label: string; proposal: Proposal };
export type Suggestion = {
  text: string;
  routine?: RoutineDraft;
  fallback?: boolean;
  proposal?: Proposal;
  choices?: Option[];
  edit?: Omit<Hold, 'id'>;
};
const timePattern = /(\d{1,2})(?::([0-5]\d))?\s*(am|pm|صباحا?|مساء|ص|م)?(?=$|\s|[.,،?!؟-])/;
const changeVerb =
  /\b(move|reschedule|push(?:ed)?(?: back)?|shift|postpone|delay(?:ed)?|change|replace|swap|shorten|cut|reduce|cancel(?:led|ed)?|delete|remove|extend|defer|put (?:.{1,75} )?off)\b|أجل|أجّل|انقل|غير|اختصر|ألغ|الغ|احذف|استبدل/;
const cancel = /\b(cancel(?:led|ed)?|delete|remove)\b|ألغ|الغ|احذف/;
const postpone = /\b(move|reschedule|push|shift|postpone|delay|put (?:.{1,75} )?off|defer)\b|أجل|انقل/;
const study =
  /\b(assignment|homework|worksheet|essay|report|stud(y|ying)|outline|task|presentation|poster|reading|project)\b|واجب|مهمة|عرض|مذاكر|تقرير/;

function getTime(s: string) {
  const m = s.match(timePattern);
  return m ? clockValue(m[1], m[2], m[3], /morning|صباح/.test(s)) : NaN;
}
function words(s: string) {
  return normalizeText(s)
    .split(/[^\p{L}\p{N}]+/u)
    .filter(
      (w) =>
        w.length >= 3 &&
        !/^(the|from|and|with|for|today|tomorrow|only|this|after|before|time|task|minutes|min|الى|إلى|بعد|اليوم|غدا|دقيقة)$/.test(
          w,
        ),
    );
}
function matches<T>(items: T[], name: (x: T) => string, text: string) {
  const tokens = new Set(words(text));
  const score = items.map((x) => {
    const label = normalizeText(name(x));
    if (label && text.includes(label)) return label.length + 20;
    return words(label).filter((w) => tokens.has(w) || tokens.has(w.replace(/^ال/, ''))).length;
  });
  const high = Math.max(0, ...score);
  return high ? items.filter((_, i) => score[i] === high) : [];
}

export function studyWindow(text: string, v: Student): StudyWindow | undefined {
  const s = normalizeText(text);
  // Submission dates and dates for doing the work are separate concepts.
  const when = s.replace(
    /(?:due|deadline|تسليم|موعد التسليم)\s+(?:on |by )?(?:next )?(?:[a-z]+day|tomorrow|today|tonight|[\u0600-\u06ff]+|\d{4}-\d\d-\d\d)(?:\s+(?:at |by |الساعة )?\d{1,2}(?::\d\d)?\s*(?:am|pm|ص|م)?)?/g,
    '',
  );
  const after = when.replace(/day after tomorrow|بعد غد/g, '').match(/(?:after|بعد)\s+(.+)/)?.[1];
  const tomorrow = plusDay(v.now.day, 1);
  if (
    /(?:keep|leave).*?(?:tonight|this evening).*?(?:clear|free)|(?:nothing|no (?:work|studying)) (?:tonight|today)|خلي الليلة فاضية/.test(
      when,
    ) &&
    !/only.+(?:on |for )?\w+day/.test(when)
  )
    return { date: tomorrow, from: 0, only: false };
  const positive = when.split(/(?:nothing|except|not) (?:on )?|لا شيء/)[0];
  const day =
    mentionedDay(positive, v.now) ??
    (/\b(?:back|by) (?:a|one|1) day\b|ليوم واحد/.test(positive) ? tomorrow : undefined);
  const only = /\bonly\b|فقط/.test(positive);
  if (after) {
    const holds = matches(
      allHolds(v.journal).filter((h) => (day ? occurs(h, day) : h.date >= v.now.day || h.weekly)),
      (h) => h.label,
      after,
    );
    if (holds.length === 1) {
      const h = holds[0];
      const date =
        day ??
        (h.date >= v.now.day
          ? h.date
          : Array.from({ length: 8 }, (_, i) => plusDay(v.now.day, i)).find((d) => occurs(h, d)));
      // Read-only sources can change independently. Keep the reviewed earliest
      // start even if the feed disappears, and let availability handle delays.
      if (date && h.end < 1440) return { date, from: h.end, only, ...(h.sourceId ? {} : { afterId: h.id }) };
    }
    const t = getTime(after);
    if (Number.isFinite(t)) return { date: day || v.now.day, from: t, only };
    if (/^(?:school|المدرسة)/.test(after))
      return { date: day || v.now.day, from: v.journal.prefs.start, only };
    return;
  }
  // An explicit study start is a lower bound. Never infer it from a due time
  // or a request like “move it by 20 minutes”.
  const at = positive.match(
    /(?:\b(?:at|to|from|starting)|الساعة)\s+(\d{1,2}(?::\d\d)?\s*(?:am|pm|ص|م)?)(?!\d|\s*(?:min|hour|hr|دقيق|ساعة))/,
  );
  if (at && postpone.test(positive)) {
    const from = getTime(at[1].trim());
    if (Number.isFinite(from)) return { date: day ?? v.now.day, from, only };
    return;
  }
  if (
    day &&
    (only ||
      /\b(on|for|until|tomorrow|tonight|today|postpone|move|push|defer|shift|delay|after|start|schedule)\b|بكرة|غدا|اليوم|انقل|أجل/.test(
        positive,
      ))
  )
    return { date: day, from: 0, only };
}

export function constrainDraft(v: Student, plan: PlanAction, text: string) {
  const window = studyWindow(text, v);
  if (!window) return plan;
  return { ...plan, tasks: plan.tasks.map((t) => ({ ...t, window })) };
}

function pick(options: Option[], ar: boolean): Suggestion {
  if (!options.length)
    return {
      text: ar
        ? 'ما الاسم والوقت الجديد؟ لم أغيّر شيئًا.'
        : 'Which item and new time did you mean? Nothing changed.',
    };
  if (options.length > 1)
    return {
      text: ar ? 'أيها تقصد؟ اختر للمعاينة.' : 'Which one did you mean? Pick one to preview.',
      choices: options,
    };
  return {
    text: ar ? 'راجع التعديل قبل الحفظ.' : 'Review the change before saving.',
    proposal: options[0].proposal,
  };
}

function changeEvent(h: Hold, s: string, now: Moment): Proposal | undefined {
  const before = h;
  if (cancel.test(s)) return { kind: 'revise', before, value: null };
  const value = eventFields(h);
  const length = h.end - h.start;
  const replacement =
    s.match(/(?:replace|swap|استبدل)\s+.+?\s+(?:with|for|بـ?)\s*(.+)$/)?.[1] ??
    s.match(
      /(?:change|rename)\s+.+?\s+(?:back )?to\s+(?!\d|(?:next |on |today|tomorrow|tonight|[a-z]+day\b))(.+)$/,
    )?.[1];
  if (replacement) {
    const label = replacement
      .split(/\s+(?:at|from|on|today|tomorrow|من|الساعة|\d)/)[0]
      .replace(/[.!?؟]+$/, '')
      .trim();
    if (!label || label.length > 100) return;
    value.label = label[0].toUpperCase() + label.slice(1);
  }
  const duration = s.match(/(\d+)\s*(?:minutes?|mins?|دقيقة|دقائق)/);
  const delta = duration ? Number(duration[1]) : /half an hour|نصف ساعة/.test(s) ? 30 : 0;
  const when = s.replace(/\d+\s*(?:minutes?|mins?|دقيقة|دقائق)/g, '').replace(/\d{4}-\d\d-\d\d/g, '');
  const time = getTime(when);
  const date = mentionedDay(s, now);
  if (date) value.date = date;
  if (/shorten|cut|reduce|extend|اختصر|قلص|مدد/.test(s)) {
    if (Number.isFinite(time)) value.end = time;
    else if (!delta) return;
    else if (/extend|مدد/.test(s)) value.end += delta;
    else if (/\bby\b|بمقدار/.test(s)) value.end -= delta;
    else value.end = value.start + delta;
  } else if (Number.isFinite(time)) {
    const range = when.match(
      /(\d{1,2}(?::\d\d)?\s*(?:am|pm|م|ص)?)\s*(?:-|to|until|إلى|الى)\s*(\d{1,2}(?::\d\d)?\s*(?:am|pm|م|ص)?)/,
    );
    const movingStart =
      range &&
      /(?:\bmove|\bshift|\breschedule|\bchange)\b.*\bfrom\s+\d/.test(when) &&
      /\bto\b/.test(range[0]) &&
      time === h.start;
    if (movingStart) {
      value.start = getTime(range[2]);
      value.end = value.start + length;
    } else if (range) {
      const parsed = readEvent('Practice ' + (date || h.date) + ' ' + range[0].trim(), now);
      if (!parsed?.exact) return;
      value.start = parsed.draft.start;
      value.end = parsed.draft.end;
    } else {
      value.start = time;
      value.end = time + (delta || length);
    }
  } else if (delta) {
    const step = /earlier|forward|أبكر/.test(s) ? -delta : delta;
    value.start += step;
    value.end += step;
  } else if (!replacement && !date) return;
  if (
    value.start < 0 ||
    value.end > 1439 ||
    value.start >= value.end ||
    (value.date === now.day && value.start < now.minute)
  )
    return;
  return { kind: 'revise', before, value };
}

function taskChange(v: Student, s: string, ar: boolean, targets: Work[]): Suggestion | undefined {
  const l = (en: string, arabic: string) => (ar ? arabic : en);
  const which = (t: Work) =>
    targets.length > 1 ? t.title + ' · ' + dayName(t.due, v.now.day, ar) + ' · ' + clock(t.by) : t.title;
  const progress = s.match(
    /(?:did|done|got(?= \d+ (?:minutes?|mins?) .+ done)|worked (?:on .+? )?for|spent|finished|logged|log|completed|studied|save|أنجزت|درست|اشتغلت|سجل|خلصت)\s+(?:another |about |the first )?(\d+)\s*(?:minutes?|mins?|دقيقة|دقائق)/,
  );
  const left = s.match(/(\d+)\s*(?:(?:minutes?|mins?|دقيقة|دقائق)\s+)?(?:left|remain|متبقية|باقية)/);
  if (progress || (left && /\b(?:have|update|record|mark)\b|باقي لي/.test(s))) {
    if (!targets.length)
      return {
        text: l(
          'Which task did you work on? Include its title and minutes.',
          'أي مهمة عملت عليها؟ اذكر اسمها وعدد الدقائق.',
        ),
      };
    const options: Option[] = [];
    for (const t of targets) {
      const from = v.journal.progress[t.id] || 0;
      if (!left && from === Number(progress?.[1]) && !/another|more|additional|إضافية/.test(s))
        return {
          text:
            l('I already have ', 'سجلت بالفعل ') +
            from +
            l(' min for ', ' د من ') +
            t.title +
            l('. Say “another” to add more.', '، قل «إضافية» لتسجيل المزيد.'),
        };
      const to = left ? t.minutes - Number(left[1]) : from + Number(progress![1]);
      if (to === from)
        return {
          text:
            l('Already recorded. ', 'سُجّلت من قبل. ') +
            t.title +
            ' · ' +
            remaining(v, t) +
            l(' min left.', ' د متبقية.'),
        };
      if (to <= from || to > t.minutes || (left && progress && to - from !== Number(progress[1])))
        return {
          text:
            t.title +
            ' · ' +
            remaining(v, t) +
            l(' min left. Please check the minutes you worked.', ' د متبقية. تحقق من الدقائق التي أنجزتها.'),
        };
      options.push({ label: which(t), proposal: { kind: 'log', id: t.id, from, to } });
    }
    return pick(options, ar);
  }
  if (
    targets.length &&
    !/[?؟]|\b(part|session|half|some|almost|didn't|not|nearly|first|just the|minutes?|mins?)\b|جزء|جلسة|نصف|دقيقة/.test(
      s,
    ) &&
    /\bi(?:'ve| have)? (?:finished|completed|am done with)\b|\bmark .+ (?:as )?(?:done|complete)\b|^خلصت |^أنهيت /.test(
      s,
    )
  ) {
    return pick(
      targets.map((t) => ({
        label: which(t),
        proposal: { kind: 'log', id: t.id, from: v.journal.progress[t.id] || 0, to: t.minutes },
      })),
      ar,
    );
  }
  if (targets.length && (postpone.test(s) || /only on|^(?:start|schedule|do|study) .+ after |فقط/.test(s))) {
    const window = studyWindow(s, v);
    if (!window)
      return {
        text: l(
          'Which day should I move the work to? The deadline will stay fixed.',
          'إلى أي يوم تريد نقل العمل؟ لن يتغير موعد التسليم.',
        ),
      };
    return pick(
      targets.map((t) => ({
        label: which(t),
        proposal: { kind: 'shift', id: t.id, before: v.journal.timing?.[t.id] ?? null, window },
      })),
      ar,
    );
  }
}

export function knownQuestion(s: string): Question | undefined {
  if (
    /heading to bed|bedtime|recap|end of (?:the )?day|what (?:did i|have i) (?:finish|complete|do|done)|how did i do|wrap up|ملخص|ماذا أنجزت|وش خلصت|قبل النوم/.test(
      s,
    )
  )
    return 'recap';
  if (
    /\b(?:am i|are we) (?:all )?(?:done|finished) (?:for )?(?:today|tonight)\b|\b(?:can|could|may|should) (?:i|we) (?:just )?(?:go to (?:bed|sleep)|sleep|call it a (?:day|night)|stop (?:now|for (?:the )?(?:day|night)|here)|rest now)\b|(?:أقدر|اقدر|هل يمكنني|ممكن) (?:أنام|انام|أرتاح)|خلصت (?:لليوم|كل شي)[؟?]/.test(
      s,
    )
  )
    return 'delay';
  if (/\bsubmit(?:ted|ting)?\b|handed in|turned in|سلمت|تسليمي/.test(s)) return 'submission';
  if (
    /(?:can|could|should) (?:i|we|it|.+?) (?:leave|wait|delay|defer|put off|skip|do .*tomorrow|postpone)|\btired\b|exhausted|before school|can wait|necessary tonight|must i|absolutely|how late can i start|latest (?:safe )?start|ما الذي يمكن تأجيله|متى لازم أبدأ|تعبان|مرهق|أخليه|اقدر أجل|ضروري|لبكرة/.test(
      s,
    )
  )
    return 'delay';
  if (/what(?:'s| has)? changed|teacher (?:just )?added|ما الذي تغير|وش تغير/.test(s)) return 'changes';
  if (
    /(?:open|left|remaining|total) (?:work|tasks?|minutes?)|how (?:many|much).*(?:work|minutes|left)|workload|كم (?:دقيقة|تبقى)/.test(
      s,
    )
  )
    return 'load';
  if (
    isPlanLookup(s) ||
    /what(?:'s| is) next|what (?:should|do) i (?:work on|do|start)(?: next| first| now)|ما التالي|وش أبدأ/.test(
      s,
    )
  )
    return 'next';
  if (
    /(?:what|when|how|which|can|do|why).*(?:\bdue\b|deadline|finish|plan for today|free|first(?! (?:tiny )?step)|my day|my (?:schedule|tasks|assignments)|start tonight|won't .*fit)|morning briefing|today's briefing|متى (?:أنتهي|اخلص)|جدولي|مواعيدي|واجباتي|وش عندي اليوم/.test(
      s,
    )
  )
    return 'brief';
}

export function localRequest(
  v: Student,
  text: string,
  arabic: boolean,
  last?: PlanAction,
  change?: string,
  forecast?: Student,
): Suggestion | undefined {
  const blocked = studentSafety(text, arabic);
  if (blocked) return blocked;
  const s = normalizeText(text);
  const ar = /[\u0600-\u06ff]/.test(text) || (!/[a-z]/i.test(text) && arabic);
  const l = (en: string, arabic: string) => (ar ? arabic : en);
  if (isStartHelp(text)) return;
  const calendar = forecast ?? v;
  const d = dayFacts(calendar);
  const targets = matches(d.open, (t) => t.title, s);
  const routine = routineRequest(v, text, ar, d.open);
  if (routine) return routine;
  const priority = priorityRequest(v, s, ar, targets, d.open);
  if (priority) return priority;
  const isEdit =
    changeVerb.test(s) &&
    !/\b(don't|do not|never|should i|can i|could i|what if)\b|لا تغير|هل يمكنني/.test(s);
  const correction =
    last && /\b(instead|only|those|make it|nothing on|actually|that plan|change it)\b|بدلا|فقط|عدلها/.test(s);
  if (correction && studyWindow(text, v) && !targets.length)
    return {
      text: l('Here’s the revised draft.', 'هذه المعاينة بعد التعديل.'),
      proposal: constrainDraft(v, last, text),
    };
  if (
    /\b(?:do not|don't|never)\b|لا تغير|لا تحجز/.test(s) &&
    (changeVerb.test(s) || /\b(?:add|record|log|save|block|mark)\b/.test(s))
  )
    return { text: l('Nothing changed.', 'لم يتغير شيء.') };
  if (targets.length && postpone.test(s) && /\b(should i|can i|could i|what if)\b|هل يمكنني/.test(s))
    return { text: answerFromPlan(calendar, 'delay', ar) };
  const targetDay = mentionedDay(s, v.now);
  const selectedDate = targets.length > 1 && targetDay && (!postpone.test(s) || /\bdue\b|تسليم/.test(s));
  const task = taskChange(v, s, ar, selectedDate ? targets.filter((t) => t.due === targetDay) : targets);
  if (task && (isEdit || !postpone.test(s))) return task;
  if (/\b(?:do not|don't|not going|no longer|never)\b|لا تغير|لا تحجز/.test(s) && changeVerb.test(s))
    return { text: l('Nothing changed.', 'لم يتغير شيء.') };
  if (isEdit) {
    const managed = matches(
      allHolds(v.journal).filter((h) => h.sourceId && (h.weekly || h.date >= v.now.day)),
      (h) => h.label,
      s,
    );
    const holds = v.journal.holds.filter((h) => h.weekly || h.date >= v.now.day);
    let selected = matches(holds, (h) => h.label, s);
    if (managed.length && !selected.length)
      return {
        text: l(
          'This comes from a calendar or your school. Change it at the source, then refresh Calendars in Week.',
          'هذا الموعد من التقويم أو المدرسة. عدّله في المصدر ثم حدّث التقويم في «الأسبوع».',
        ),
      };
    if (
      !selected.length &&
      /\b(it|event|appointment|commitment|that block)\b|الموعد/.test(s) &&
      !study.test(s)
    )
      selected = holds;
    if (selected.length) {
      const options = selected.flatMap((h) => {
        const proposal = changeEvent(h, s, v.now);
        const label = h.label + ' · ' + dayName(h.date, v.now.day, ar) + ' · ' + clock(h.start);
        return proposal ? [{ label, proposal }] : [];
      });
      return pick(options, ar);
    }
    if (cancel.test(s) || /replace|swap|shorten|\bmove\b|اختصر|استبدل/.test(s)) return pick([], ar);
  }
  const arrival = s.match(
    /(?:won't (?:be|get) home until|not home (?:until|till)|(?:home|back|free|arrive) (?:at|by|until)|can(?:not|'t) start (?:until|before)|بوصل الساعة|لن أصل قبل)\s*(.+)/,
  );
  if (arrival) {
    const end = getTime(arrival[1]);
    if (Number.isFinite(end) && end > v.now.minute && end < 1440) {
      const proposal: Proposal = {
        kind: 'hold',
        value: { label: l('Away', 'خارج المنزل'), start: v.now.minute, end, date: v.now.day, weekly: false },
      };
      const preview = schedulePreview(v, proposal);
      if (preview.valid) {
        const forecast = {
          ...v,
          journal: { ...v.journal, holds: [...v.journal.holds, { ...proposal.value, id: 'forecast' }] },
        };
        return {
          text:
            l('If you start at ', 'إذا بدأت في ') + clock(end) + '\n' + answerFromPlan(forecast, 'delay', ar),
          proposal,
        };
      }
    }
  }
  if (
    /\b(?:zoning out|tiny (?:first )?step|mind wanders|trouble concentrating|distracted)\b/.test(s) &&
    !/\b(?:deadline|schedule|due|tonight)\b/.test(s)
  )
    return;
  const intent = knownQuestion(s);
  const lookup = calendarQuestion(calendar, d, s, ar, intent);
  if (lookup) return { text: lookup, proposal: forecast ? undefined : (d.fix ?? d.release) };
  const answer = (q: Question) => ({
    text: answerFromPlan(calendar, q, ar, change),
    proposal: forecast
      ? undefined
      : (d.fix ?? d.release ?? (q === 'delay' ? lighterOption(v, d) : undefined)),
  });
  if (
    intent === 'recap' ||
    intent === 'submission' ||
    intent === 'delay' ||
    intent === 'changes' ||
    intent === 'next' ||
    intent === 'load'
  ) {
    return answer(intent);
  }
  if (
    d.conflicts.length &&
    /\b(fix|fit|recover|missed|make room|shortfall|help|behind|tonight only|just for tonight)\b|الليلة فقط|ما يكفي|رتب لي/.test(
      s,
    )
  )
    return answer('delay');
  if (intent === 'brief' && !/new (?:task|plan)|\d+ (?:minutes?|mins?) (?:for|on)|add .+ task/.test(s))
    return answer(intent);
  if (/\b(schedule|plan|add|organize|split)\b/.test(s) && study.test(s)) return;
  const event = readEvent(text, v.now);
  if (event) {
    if (!event.exact)
      return { text: l('Check the time before saving.', 'تحقق من الوقت قبل الحفظ.'), edit: event.draft };
    return {
      text: l('Here’s what would change.', 'إليك التغييرات المقترحة.'),
      proposal: { kind: 'hold', value: event.draft },
    };
  }
}

// Never treat free-form model prose as a calendar promise or a mutation.
export function checkedDraft(v: Student, plan: PlanAction, text: string, ar: boolean): Suggestion {
  const constrained = constrainDraft(v, plan, text);
  if (
    /(?:\bafter\b|بعد)\s+/.test(normalizeText(text).replace(/day after tomorrow|بعد غد/g, '')) &&
    constrained === plan
  ) {
    const anchor = normalizeText(text)
      .split(/(?:\bafter\b|بعد)\s+/)
      .at(-1)
      ?.split(/[.?!،,]/)[0]
      .slice(0, 48);
    return {
      text: ar
        ? 'ما وقت انتهاء «' + anchor + '»؟ اذكر الوقت لمعاينة الخطة.'
        : 'What time does “' +
          anchor +
          '” end? Include the time or the full event name so I can schedule around it.',
    };
  }
  const open = arrange(v.journal, v.jobs, v.now).open;
  const duplicate = constrained.tasks.find((t) =>
    open.some((w) => normalizeText(t.title) === normalizeText(w.title)),
  );
  if (duplicate)
    return {
      text:
        duplicate.title +
        (ar
          ? ' موجودة بالفعل. يمكنك نقلها أو تسجيل الدقائق المنجزة.'
          : ' is already on your list. You can move it or log minutes instead.'),
    };
  const specified =
    /\b(?:due|deadline|hand in|submit|by (?:today|tomorrow|[a-z]+day|\d))\b|تسليم|موعد|بحلول/.test(
      normalizeText(text),
    );
  return {
    text: specified
      ? ar
        ? 'راجِع مواعيد الدراسة المحسوبة قبل الاعتماد.'
        : 'Check the scheduled times below before saving.'
      : ar
        ? 'موعد التسليم مقترح. راجعه أو عدّله قبل اعتماد الخطة.'
        : 'This is a suggested deadline. Check or edit each due date before saving.',
    proposal: constrained,
  };
}

// One concrete starter is still useful with the private connection locked,
// or if the upstream answer is an agenda, a mutation, or an empty control token.
export function startingStep(text: string) {
  const ar = /[\u0600-\u06ff]/.test(text);
  const l = (en: string, arabic: string) => (ar ? arabic : en);
  if (/\b(?:report|essay|paper|draft)\b|تقرير|مقال/i.test(text))
    return l(
      'Open your report and write a rough title. You can change it later.',
      'افتح ملف التقرير واكتب عنوانًا مؤقتًا. يمكنك تغييره لاحقًا.',
    );
  if (/\b(?:slides?|presentation)\b|عرض/i.test(text))
    return l('Open a blank slide and type a working title.', 'افتح شريحة فارغة واكتب عنوانًا مؤقتًا.');
  if (/\b(?:revise|study|review|exam|quiz)\b|اختبار|مراجعة/i.test(text))
    return l(
      'Open your notes and circle one heading to review.',
      'افتح ملاحظاتك وضع دائرة حول عنوان واحد لمراجعته.',
    );
  return l(
    'Open the assignment and underline the first thing it asks you to do.',
    'افتح الواجب وضع خطًا تحت أول شيء مطلوب منك.',
  );
}

// Treat model-only control tokens as hints. Only the verified calendar can state
// that work fits or supply exact appointment times.
export function modelReply(v: Student, text: string, raw: string): Suggestion {
  const ar = /[\u0600-\u06ff]/.test(text);
  const blocked = studentSafety(text) ?? unsafeResponse(raw, ar);
  if (blocked) return { text: blocked.text, fallback: true };
  const parsed = parsePlan(raw, v.now.day);
  const clean = parsed.text
    .replace(/\[\[[^\]\n]{1,40}\]\]/g, '')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .trim();
  const claim =
    /\b(?:i(?:'ve| have)? (?:scheduled|changed|moved|saved|updated|added|submitted|booked|cancelled|rescheduled)|(?:you(?:'ll| will)|your plan) (?:finish|start)|(?:is|are|was|been) (?:now )?(?:scheduled|moved|submitted|saved|added|booked)|\d{1,2}:\d\d|\d{1,2}\s*(?:am|pm))\b|تم (?:تسجيل|تعديل|حفظ|نقل)|عدلت جدولك|نقلت الموعد/i;
  const unsupported = !clean || claim.test(normalizeText(clean)) || /\[\[DAY\]\]/i.test(raw);
  const planMarker = /\[\[\s*PLAN\s*\]\]/i.test(raw);
  if (isStartHelp(text)) {
    if (
      unsupported ||
      planMarker ||
      clean.length > 340 ||
      /\b(?:finish by|next deadline|i (?:have )?(?:moved|scheduled|changed))\b/i.test(clean)
    )
      return { text: startingStep(text), fallback: true };
    return { text: clean };
  }
  if (parsed.plan) return checkedDraft(v, parsed.plan, text, ar);
  if (planMarker)
    return {
      text: ar
        ? 'تعذّر التحقق من الخطة. اذكر الاسم والدقائق وموعد التسليم.'
        : 'I couldn’t verify this draft. Try the task name, minutes and due date.',
    };
  if (unsupported)
    return {
      text: answerFromPlan(v, knownQuestion(normalizeText(text)) ?? 'brief', ar),
      proposal: dayFacts(v).fix,
    };
  return { text: clean };
}
