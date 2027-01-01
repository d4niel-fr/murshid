import {
  blankCampus,
  newJournal,
  projection,
  arrange,
  change,
  clock,
  plusDay,
  type Campus,
  type Actor,
  type Action,
  type Student,
  type ScheduleEdit,
} from '@murshid/core/compass';
import { inverse, planningContext, schedulePreview, type Undo } from '../manager/proposals';
import { localRequest } from '../manager/student-intent';
import { normalizeText, mentionedDay, readEvent, clockValue } from '../manager/events';
import { classify } from './intent';
import { studentSafety } from '../../lib/student-safety';

// Simulated Monday afternoon so the same demo is reproducible even after the event.
export const now = { day: '2026-12-28', minute: 15 * 60 };
const person: Actor = { id: 's0', role: 'student', name: 'Sam' };
const tutor: Actor = { id: 't0', role: 'teacher', name: 'Ms Ali' };
export const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
export const arabicDays = ['الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت', 'الأحد'];
export function dayLabel(date: string, ar: boolean) {
  const index = days.findIndex((_, i) => plusDay(now.day, i) === date);
  return (ar ? arabicDays : days)[index] ?? date;
}
export type Week = {
  campus: Campus;
  revision: number;
  undo: (Undo | { kind: 'undoImport'; recipients: string[] })[];
};
export function openWeek(): Week {
  const campus = blankCampus();
  // Fictional study-window preferences only. Counts and time slots are computed at runtime.
  const profiles = [
    ['Sam', 1080, 1260],
    ['Alex', 1020, 1185],
    ['Zara', 1050, 1200],
    ['Omar', 1020, 1260],
    ['Tariq', 1020, 1200],
    ['Noor', 1080, 1140],
    ['Jamal', 1080, 1215],
    ['Sana', 1050, 1160],
  ] as const;
  profiles.forEach(([name, start, end], i) => {
    const id = 's' + i;
    campus.students.push({ id, name });
    const j = newJournal();
    j.prefs = { ...j.prefs, start, end, share: i > 0 && i < 7 };
    if (i === 1) {
      j.shareContext = true;
      j.routine = [
        {
          id: 'training',
          label: 'Fencing lesson at the sports hall',
          kind: 'activity',
          start: 1095,
          end: 1185,
          days: [1, 2, 3, 4, 5],
        },
      ];
    }
    if (i === 0) {
      const school = [1, 2, 3, 4, 5],
        daily = [1, 2, 3, 4, 5, 6, 7];
      j.routine = [
        { id: 'morning', label: 'Breakfast', kind: 'breakfast', start: 390, end: 410, days: daily },
        { id: 'travel', label: 'School bus', kind: 'commute', start: 420, end: 465, days: school },
        { id: 'noon', label: 'Lunch', kind: 'lunch', start: 735, end: 765, days: daily },
        { id: 'home', label: 'Family time', kind: 'family', start: 930, end: 990, days: daily },
        { id: 'evening', label: 'Dinner', kind: 'dinner', start: 1260, end: 1290, days: [2, 3, 4, 5, 6, 7] },
      ];
    }
    campus.journals[id] = j;
  });
  campus.teachers.push({ name: tutor.name, id: tutor.id });
  const group = {
    teacher: tutor.id,
    id: 'physics',
    name: '10B · Physics',
    members: campus.students.map((p) => p.id),
  };
  campus.courses.push(group, {
    id: 'robotics',
    teacher: tutor.id,
    name: '11A · Robotics',
    members: ['s2', 's3', 's4', 's7'],
  });
  campus.lessons = { physics: [1, 2, 3, 4, 5].map((day) => ({ day, start: 480, end: 525 })) };
  // Classmates already have the notice. Sam imports it on request.
  campus.work.push({
    id: 'lab',
    title: 'Physics lab report',
    subject: 'Physics',
    minutes: 90,
    due: plusDay(now.day, 2),
    by: 540,
    course: group.id,
    recipients: group.members.slice(1),
    url: '',
  });
  return { campus, revision: 0, undo: [] };
}
export function adminView(w: Week) {
  return projection(w.campus, { role: 'admin', id: 'ad', name: 'Ms Khan' }, now);
}
export function commitSample(w: Week, role: Actor['role'], cmd: Action) {
  const actor =
    role === 'student'
      ? person
      : role === 'teacher'
        ? tutor
        : { role: 'admin' as const, id: 'ad', name: 'Ms Khan' };
  const campus = structuredClone(w.campus);
  const revision = w.revision + 1;
  if (!change(campus, actor, cmd, now, 'sample-' + revision)) return;
  return { ...w, campus, revision };
}
export function student(w: Week): Student {
  return projection(w.campus, person, now) as Student;
}
export function editedWeek(w: Week) {
  const s = student(w);
  return arrange(s.journal, s.jobs, s.now);
}
export function addReport(w: Week, minutes: number) {
  if (
    !student(w).access.teams ||
    w.campus.work[0].recipients === null ||
    ![30, 60, 90, 120, 150, 180].includes(minutes)
  )
    return w;
  const campus = structuredClone(w.campus);
  campus.work[0].recipients = null;
  campus.journals[person.id].effort.lab = minutes;
  return { ...w, campus, revision: w.revision + 1 };
}
function apply(w: Week, command: Action) {
  const campus = structuredClone(w.campus);
  const revision = w.revision + 1;
  if (!change(campus, person, command, now, 'sample-' + revision)) return;
  return { ...w, campus, revision };
}
export function update(w: Week, kind: 'share' | 'help' | 'undo', enabled = false): Week {
  if (kind === 'undo') {
    const action = w.undo.at(-1);
    if (action?.kind === 'undoImport') {
      const campus = structuredClone(w.campus);
      campus.work[0].recipients = action.recipients;
      const journal = campus.journals[person.id];
      delete journal.timing?.lab;
      delete journal.effort.lab;
      return { ...w, campus, revision: w.revision + 1, undo: w.undo.slice(0, -1) };
    }
    const restored = action && apply(w, action);
    return restored ? { ...restored, undo: w.undo.slice(0, -1) } : w;
  }
  return (
    apply(
      w,
      kind === 'share'
        ? { kind: 'settings', prefs: { ...student(w).journal.prefs, share: enabled } }
        : { kind: 'status', signal: enabled ? 'support' : 'off' },
    ) ?? w
  );
}
export function tryChange(w: Week, edit: ScheduleEdit): Week | undefined {
  if (!edit || schedulePreview(student(w), edit).blocked) return;
  const next = apply(w, edit);
  if (!next) return;
  const undo = inverse(edit, student(next), student(w));
  return { ...next, undo: undo ? [...w.undo.slice(-5), undo] : [] };
}
// Only the fictional sample gets this extra task. Replacing or removing it never writes to a school.
export function clearAssignment(w: Week): Week {
  if (!w.campus.work.some((t) => t.id === 'practice')) return w;
  const campus = structuredClone(w.campus);
  campus.work = campus.work.filter((t) => t.id !== 'practice');
  const own = campus.journals[person.id];
  if (own.timing) delete own.timing.practice;
  if (own.priorities) delete own.priorities.practice;
  return {
    ...w,
    campus,
    revision: w.revision + 1,
    undo: w.undo.filter((action) => !('id' in action && action.id === 'practice')),
  };
}
export function simulateAssignment(w: Week, minutes: number, day: number): Week {
  if (
    ![30, 60, 90, 120, 150, 180].includes(minutes) ||
    !Number.isInteger(day) ||
    day < 0 ||
    day >= days.length ||
    !student(w).access.teams ||
    w.campus.work[0].recipients !== null
  )
    return w;
  const base = clearAssignment(w);
  const campus = structuredClone(base.campus);
  campus.work.push({
    id: 'practice',
    title: 'Practice problems',
    subject: 'Physics',
    minutes,
    due: plusDay(now.day, day),
    by: 1439,
    course: 'physics',
    recipients: null,
    url: '',
  });
  return { ...base, campus, revision: base.revision + 1 };
}
export function teacherView(w: Week) {
  const view = projection(clearAssignment(w).campus, tutor, now);
  if (view.role !== 'teacher') throw Error('Invalid teacher role');
  return view;
}
export function teacher(w: Week, minutes: number) {
  // Re-evaluate the same draft against existing work. Never count its own minutes twice.
  const view = teacherView(w);
  const group = planningContext(view, 'physics', undefined, minutes);
  if (!('fitsByDay' in group) || !group.fitsByDay) throw Error('Missing class');
  const total = group.groupSize,
    fits = group.fitsByDay;
  return {
    total,
    minutes,
    fits,
    unknown: total - group.sharedCount,
    first: fits.findIndex((f) => f > total / 2),
    help: view.students.some((p) => p.signal === 'support'),
  };
}
export type ClassInfo = ReturnType<typeof teacher>;
export function brief(t: ClassInfo, index: number, ar: boolean) {
  if (!Number.isInteger(index) || index < 0 || index >= days.length) return '';
  return ar
    ? 'الفيزياء · الصف 10B\nمسائل تدريبية · ' +
        t.minutes +
        ' دقيقة\nالتسليم بنهاية يوم ' +
        arabicDays[index] +
        ' في تيمز.'
    : '10B · Physics\nPractice problems · ' +
        t.minutes +
        ' minutes\nSubmit in Teams by the end of ' +
        days[index] +
        '.';
}
export type Reply = { intent: string; text: string; edit?: ScheduleEdit; safety?: true };
export function propose(w: Week, message: string, ar: boolean): Reply {
  const blocked = studentSafety(message, ar);
  if (blocked) return blocked;
  const msg = message.trim().slice(0, 260),
    s = normalizeText(msg),
    v = student(w);
  const l = (en: string, arabic: string) => (ar ? arabic : en);
  const reply = (intent: string, en: string, arabic: string, edit?: ScheduleEdit) => ({
    intent,
    text: l(en, arabic),
    edit,
  });
  const intent = classify(s);
  const negated = /\b(don't|do not|never|not going|no longer|won't)\b|لا (تحجز|تضف|تغير|تلغ)/.test(s);
  if (negated)
    return reply(
      'clarify',
      'I left your plan as it was. Tell me what should change.',
      'لم أغير خطتك. أخبرني بما تريد تعديله.',
    );
  const doForMe =
    /^(?:(?:can|will|could|would) you |please )?(?:write|do|solve|complete|finish) (?:my|this|the|me an?) (?:\w+ ){0,3}(?:essay|report|homework|assignment|worksheet|test)\b|(?:اكتب|أنجز|انجز|حل) (?:لي |عني )?(?:مقال|واجب|التقرير|تقرير|المقال|الواجب)/.test(
      s,
    );
  // “Move my lab report” and “Write my lab report” share most of their
  // features. Explicit calendar verbs outweigh that similarity, but never
  // override a request to do the work, even as the second half of a message.
  const asksForWork =
    /\b(?:write|solve|complete|finish|answer) (?:it|that|this|the whole thing) (?:for me|on my behalf|instead of me)\b/.test(
      s,
    );
  const scheduling =
    /\b(?:time|plan|schedule|add|calendar|move|shift|reschedule|replan|postpone|delay|push|start|begin|bring forward)\b|خطط|جدول|موعد|وقت|[اأ]نقل|ننقل|[اأ]جل/.test(
      s,
    );
  if (doForMe || asksForWork || (intent === 'integrity' && !scheduling))
    return reply(
      'integrity',
      'I can help plan the work. You’ll need to write it yourself. Try “Add my essay to the plan for Friday.”',
      'يمكنني تنظيم وقت الدراسة. عليك كتابة العمل بنفسك. جرّب «أضف مقالي إلى خطتي يوم الجمعة».',
    );
  const task =
    /\b(essay|homework|revision|reading|worksheet|assignment|presentation)\b|مقالي|مقال|واجب|مراجعة/.exec(s);
  const add = /\b(schedule|add|plan|put|make time|set aside)\b|أضف|اضف|نظم|جدول/.test(s);
  if (task && (add || intent === 'plan') && !/\b(cancel|remove|delete|move)\b/.test(s)) {
    const due = mentionedDay(s, now);
    if (!due || due < now.day || due > plusDay(now.day, 6))
      return reply(
        'clarify',
        'Which day this week is it due? Try “Add my essay for Friday, 45 minutes.”',
        'ما يوم التسليم هذا الأسبوع؟ جرّب «أضف مقالي ليوم الجمعة لمدة ٤٥ دقيقة».',
      );
    const time = s.match(/(\d+)\s*(?:minutes?|mins?|دقيقة)/);
    const duration = s.match(/(\d+)\s*(?:hours?|hrs?|ساعة)/);
    const minutes = time || duration ? Number(time?.[1] || 0) + Number(duration?.[1] || 0) * 60 : 45;
    const timeInput = s
      .replace(/\d{4}-\d\d-\d\d/g, '')
      .replace(/\d+\s*(?:minutes?|mins?|hours?|hrs?|دقيقة|ساعة)/g, '');
    const matches = Array.from(
      timeInput.matchAll(/(?:^|\s|,|،)(\d{1,2})(?::(\d{1,2}))?\s*(am|pm|صباحا?|مساء|ص|م)?(?=$|\s|[.,،?؟!])/g),
    );
    const match = matches[0];
    const by = match ? clockValue(match[1], match[2], match[3]) : 21 * 60;
    if (
      matches.length > 1 ||
      !Number.isFinite(by) ||
      by < 1 ||
      (due === now.day && by <= now.minute) ||
      (match && !match[2] && !match[3]) ||
      (/\d/.test(timeInput) && !match)
    )
      return reply(
        'clarify',
        'Give one future due time, for example “Add my essay for Friday at 9 am, 45 minutes.”',
        'أدخل وقت تسليم واحدًا في المستقبل، مثل «أضف مقالي يوم الجمعة الساعة ٩ صباحًا لمدة ٤٥ دقيقة».',
      );
    if (minutes < 5 || minutes > 600)
      return reply('clarify', 'Choose between 5 and 600 minutes.', 'اختر ما بين ٥ و٦٠٠ دقيقة.');
    const title =
      task[0].includes('مقال') || task[0] === 'essay'
        ? l('Finish my essay', 'إنهاء مقالي')
        : task[0].charAt(0).toUpperCase() + task[0].slice(1);
    if (v.jobs.some((j) => j.title === title))
      return reply('clarify', 'That task is already on your plan.', 'هذه المهمة ضمن خطتك بالفعل.');
    const edit: ScheduleEdit = {
      kind: 'plan',
      batch: 'aaaaaaaa-aaaa-4000-8000-' + String(w.revision + 1).padStart(12, '0'),
      tasks: [{ due, by, title, minutes }],
    };
    return reply(
      'plan',
      title +
        ' · ' +
        minutes +
        ' min · due ' +
        dayLabel(due, false) +
        ' at ' +
        clock(by) +
        '. Check the details before adding it.',
      title +
        ' · ' +
        minutes +
        ' دقيقة · التسليم ' +
        dayLabel(due, true) +
        ' الساعة ' +
        clock(by) +
        '. تحقق من التفاصيل قبل الإضافة.',
      edit,
    );
  }
  // In "I have practice from 6 to 7. Can you move my report?" the
  // range belongs to the commitment, not the requested study start.
  const conflict = msg.match(
    /^(.+?)[.,،!?؟;]\s*(?:(?:can|could|would) you |please )?(?:move|reschedule|shift|replan|انقل|أجل|غيّر)\s+([^.!?؟]+)[.!?؟]*$/i,
  );
  if (
    conflict &&
    !/\d|[٠-٩]|tomorrow|today|after|before|(?:mon|tues|wednes|thurs|fri|satur|sun)day|غدا|بعد|قبل/i.test(
      conflict[2],
    )
  ) {
    const event = readEvent(conflict[1], now);
    if (
      event?.exact &&
      event.draft.date <= plusDay(now.day, 6) &&
      /(?:\d|[٠-٩])\s*(?:am|pm|ص|م)?\s*(?:to|until|till|-|إلى|الى)\s*(?:\d|[٠-٩])/i.test(conflict[1])
    )
      return reply('protect', 'Review the time before applying.', 'راجع الوقت قبل التطبيق.', {
        kind: 'hold',
        value: event.draft,
      });
  }
  const local = localRequest(v, msg, ar);
  if (local?.proposal && ['hold', 'revise', 'shift', 'extend', 'priority'].includes(local.proposal.kind)) {
    if (local.proposal.kind === 'hold' && local.proposal.value.date > plusDay(now.day, 6))
      return reply('clarify', 'Choose a day in the sample week.', 'اختر يوماً في أسبوع التجربة.');
    return reply('protect', local.text, local.text, local.proposal);
  }
  if (local?.edit || local?.choices)
    return reply(
      'clarify',
      'Which event and time? Include the day, start and end. For example, “Training today from 6 to 8 pm”.',
      'ما الموعد والوقت؟ حدّد اليوم والبداية والنهاية مثل «تدريب اليوم من ٦ إلى ٨ مساء».',
    );
  if (local?.text) return { intent: 'question', text: local.text };
  if (intent === 'protect') {
    const move = readEvent('I have ' + msg, now);
    if (move?.exact && move.draft.date <= plusDay(now.day, 6))
      return reply('protect', 'Check the time before applying.', 'تحقق من الوقت قبل التطبيق.', {
        kind: 'hold',
        value: move.draft,
      });
  }
  if (intent === 'next' || intent === 'deadline') {
    const job = editedWeek(w).blocks[0];
    if (job)
      return {
        intent,
        text:
          intent === 'next'
            ? l('Start with ', 'ابدأ بـ ') +
              job.task.title +
              ' · ' +
              dayLabel(job.date, ar) +
              ' ' +
              clock(job.at)
            : job.task.title +
              ' · ' +
              l('due ', 'التسليم ') +
              dayLabel(job.task.due, ar) +
              ' ' +
              clock(job.task.by),
      };
  }
  return reply(
    'clarify',
    'I need a specific task or time. Try “Dinner tonight from 6 to 7 pm” or “What’s next?”',
    'أحتاج إلى مهمة أو وقت محدد. جرّب «عشاء اليوم من ٦ إلى ٧ مساء» أو «ما المهمة التالية؟».',
  );
}
