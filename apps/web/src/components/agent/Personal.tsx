import { useRef, useState } from 'react';
import { ArrowRight, Check, ChevronRight, LockKeyhole, Mail, Plus, Trash2 } from 'lucide-react';
import {
  clock,
  connectorIds,
  dayKinds,
  minute,
  plusDay,
  validRoutine,
  type Action,
  type DayPart,
  type Staff,
  type Student,
  type SchoolConnector,
} from '@murshid/core/compass';
import { route } from './decisions';
import { readNotice } from './notice';
import type { Localise } from './Studio';
import { Panel } from './Studio';
import type { Sample } from './Brief';

export type WriteAction = (cmd: Action) => Promise<boolean>;
type Shared = { l: Localise; ar: boolean; write: WriteAction };
type PersonalProps = Shared & { v: Student };
const dayName = (id: number, ar: boolean) =>
  new Date('2024-01-0' + id + 'T00:00:00Z').toLocaleDateString(ar ? 'ar' : 'en', {
    weekday: 'short',
    timeZone: 'UTC',
  });
const names = (l: Localise) => ({
  breakfast: l('Breakfast', 'فطور'),
  lunch: l('Lunch', 'غداء'),
  dinner: l('Dinner', 'عشاء'),
  family: l('Family time', 'وقت العائلة'),
  commute: l('Travel', 'تنقل'),
  activity: l('Extracurricular', 'نشاط لامنهجي'),
  rest: l('Rest', 'راحة'),
  personal: l('Personal time', 'وقت شخصي'),
});
const sourceNames = (l: Localise) => ({
  teams: [
    l('Microsoft Teams', 'مايكروسوفت تيمز'),
    l('Class assignments from the connected school', 'تكليفات من المدرسة المرتبطة'),
  ],
  calendar: [
    l('School calendar', 'تقويم المدرسة'),
    l('Lessons from the current timetable', 'الحصص من الجدول الحالي'),
  ],
  email: [
    l('School email', 'البريد المدرسي'),
    l(
      'Student-selected notices, with a review before adding a task',
      'إشعارات يختارها الطالب ويراجعها قبل إضافة المهمة',
    ),
  ],
});

export function RoutineEditor({ v, l, ar, write }: { v: Student } & PersonalProps) {
  const current = v.journal.routine ?? [];
  const [active, edit] = useState<DayPart>();
  const [version, before] = useState<string | null>(null);
  const [message, tell] = useState('');
  const [busy, wait] = useState(false);
  const titles = names(l);
  const invalid =
    active &&
    (!validRoutine([...current.filter((x) => x.id !== active.id), active]) ||
      route(active.label, ar).kind === 'safety');
  const exists = current.some((x) => x.id === active?.id);
  function start(p?: DayPart) {
    tell('');
    before(v.journal.routineVersion ?? null);
    edit(
      p ?? {
        id: crypto.randomUUID(),
        kind: 'dinner',
        label: titles.dinner,
        start: 1140,
        end: 1170,
        days: [1, 2, 3, 4, 5, 6, 7],
      },
    );
  }
  async function save(remove = false) {
    if (!active || (!remove && invalid) || busy) return;
    const parts = current.filter((x) => x.id !== active.id);
    if (!remove) parts.push(active);
    wait(true);
    try {
      if (await write({ kind: 'routine', before: version, parts })) {
        edit(undefined);
        tell(l('Your private week was recalculated.', 'أعدت حساب أسبوعك الخاص.'));
      } else
        tell(
          l(
            'The week changed. Reopen this time and try again.',
            'تغير الأسبوع. افتح الوقت مجددًا وأعد المحاولة.',
          ),
        );
    } finally {
      wait(false);
    }
  }
  return (
    <>
      <p>
        {l(
          'Tell me when you eat, travel, see family or take a break. I’ll keep that time free whenever I plan your work.',
          'حدّد مواعيد وجباتك وتنقلاتك ووقتك مع العائلة أو للراحة. سأحفظ تلك الأوقات عند تنظيم دراستك.',
        )}
      </p>
      <div className="ms-lines">
        {[...current]
          .sort((a, b) => a.start - b.start)
          .map((p) => (
            <button key={p.id} className="ms-line" onClick={() => start(p)}>
              <span>
                <b>{p.label}</b>
                <small>
                  {p.days.length === 7
                    ? l('Every day', 'كل يوم')
                    : p.days.map((d) => dayName(d, ar)).join(' · ')}
                </small>
              </span>
              <time dir="ltr">
                {clock(p.start)} – {clock(p.end)}
              </time>
              <ChevronRight size={15} />
            </button>
          ))}
      </div>
      <button className="ms-action" onClick={() => start()}>
        <Plus size={15} />
        {l('Protect a time', 'احجز وقتًا خاصًا')}
      </button>
      {!active && message && (
        <small className="ma-soft" role="status">
          {message}
        </small>
      )}
      <p className="ma-soft">
        <LockKeyhole size={13} />{' '}
        {l(
          'Only you see this list. Use sample details in a demo.',
          'أنت فقط ترى القائمة. استخدم بيانات تجريبية في العرض.',
        )}
      </p>
      {active && (
        <Panel title={l('Protect this time', 'احجز هذا الوقت')} ar={ar} close={() => edit(undefined)}>
          <form
            className="ma-cv ms-routine"
            onSubmit={(e) => {
              e.preventDefault();
              void save();
            }}
          >
            <label>
              {l('Type', 'النوع')}
              <select
                value={active.kind}
                onChange={(e) => {
                  const kind = e.currentTarget.value as DayPart['kind'];
                  edit({ ...active, kind, label: titles[kind] });
                }}
              >
                {dayKinds.map((k) => (
                  <option key={k} value={k}>
                    {titles[k]}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {l('Private name', 'اسم خاص')}
              <input
                value={active.label}
                onChange={(e) => edit({ ...active, label: e.target.value })}
                maxLength={80}
                required
              />
            </label>
            <div className="ms-pair">
              <label>
                {l('Starts', 'البداية')}
                <input
                  type="time"
                  required
                  value={Number.isFinite(active.start) ? clock(active.start) : ''}
                  onChange={(e) => edit({ ...active, start: e.target.value ? minute(e.target.value) : NaN })}
                />
              </label>
              <label>
                {l('Ends', 'النهاية')}
                <input
                  type="time"
                  required
                  value={Number.isFinite(active.end) ? clock(active.end === 1440 ? 0 : active.end) : ''}
                  onChange={(e) =>
                    edit({ ...active, end: e.target.value ? minute(e.target.value) || 1440 : NaN })
                  }
                />
              </label>
            </div>
            <div className="ma-week">
              {[1, 2, 3, 4, 5, 6, 7].map((d) => (
                <button
                  key={d}
                  type="button"
                  aria-pressed={active.days.includes(d)}
                  onClick={() =>
                    edit({
                      ...active,
                      days: active.days.includes(d)
                        ? active.days.filter((t) => t !== d)
                        : [...active.days, d].sort(),
                    })
                  }
                >
                  {dayName(d, ar)}
                </button>
              ))}
            </div>
            {active.kind === 'activity' && (
              <small>
                {l(
                  'If you allow broad reasons, this can be described as extracurriculars. Your title stays private.',
                  'عند السماح بالأسباب العامة يمكن وصفه كنشاط لامنهجي. يبقى الاسم خاصًا.',
                )}
              </small>
            )}
            {invalid && (
              <small role="alert">
                {l(
                  'Choose a valid name, a day and a time that doesn’t overlap another routine. Split overnight hours at midnight.',
                  'اختر اسمًا ويومًا ووقتًا صالحًا دون تعارض. قسّم الفترات الليلية عند منتصف الليل.',
                )}
              </small>
            )}
            {message && <p role="alert">{message}</p>}
            <div className="ma-row">
              {exists && (
                <button type="button" className="ma-quiet" disabled={busy} onClick={() => save(true)}>
                  <Trash2 size={14} />
                  {l('Remove time', 'أزل الوقت')}
                </button>
              )}
              <button className="ma-primary" disabled={invalid || busy}>
                <Check size={15} />
                {l('Save routine', 'احفظ الروتين')}
              </button>
            </div>
          </form>
        </Panel>
      )}
    </>
  );
}

function Switch({
  title,
  detail,
  value,
  change,
  disabled,
}: {
  title: string;
  detail?: string;
  value: boolean;
  change: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={value}
      aria-label={title}
      className="ma-toggle"
      disabled={disabled}
      onClick={change}
    >
      <div>
        <b>{title}</b>
        {detail && <small>{detail}</small>}
      </div>
      <span aria-hidden="true" />
    </button>
  );
}
export function Sharing({ v, l, write, sample }: { sample?: Sample } & PersonalProps) {
  const { prefs, signal, shareContext } = v.journal;
  const [busy, wait] = useState(false);
  const active = signal === 'support' && v.journal.signalDate === v.now.day;
  async function save(action: Action) {
    wait(true);
    try {
      await write(action);
    } finally {
      wait(false);
    }
  }
  return (
    <>
      <p>
        {l(
          'Your calendar stays yours. When a teacher checks a deadline, I can reply with how much of the work fits. You decide what else to share.',
          'تقويمك خاص. عند مراجعة المعلم لموعد التسليم يمكنني مشاركة نسبة العمل الذي يتسع له وقتك. تقرّر ما تشاركه.',
        )}
      </p>
      <Switch
        title={l('Share workload estimate', 'شارك تقدير الوقت')}
        detail={l(
          'A time estimate for schoolwork. No personal event names or locations.',
          'تقدير الوقت للعمل المدرسي دون أسماء أحداث أو أماكن خاصة.',
        )}
        value={prefs.share}
        disabled={busy}
        change={() => save({ kind: 'settings', prefs: { ...prefs, share: !prefs.share } })}
      />
      <Switch
        title={l('Allow a broad reason', 'السماح بسبب عام')}
        detail={l(
          'For example, extracurriculars. Never the activity or its time.',
          'مثل الأنشطة اللامنهجية دون تحديد النشاط أو توقيته.',
        )}
        value={!!(prefs.share && shareContext)}
        disabled={busy || !prefs.share}
        change={() => save({ kind: 'context', enabled: !shareContext })}
      />
      <Switch
        title={l('Ask for a check-in', 'اطلب متابعة')}
        detail={l(
          'Ask for support today, even with sharing off.',
          'اطلب المساعدة اليوم حتى دون مشاركة الوقت.',
        )}
        value={active}
        disabled={busy}
        change={() => save({ kind: 'status', signal: active ? 'off' : 'support' })}
      />
      {sample && (
        <button className="ms-action" onClick={() => sample.go('teacher')}>
          {l('See the teacher view', 'افتح عرض المعلم')}
          <ArrowRight size={15} />
        </button>
      )}
    </>
  );
}

export function Connectors({
  v,
  l,
  write,
  sample,
  setup,
}: Shared & { v: Staff; sample?: Sample; setup: () => void }) {
  const [picked, pick] = useState(v.students[0]?.id ?? '');
  const person = v.students.find((p) => p.id === picked) ?? v.students[0];
  const grants = v.grants?.[person?.id];
  const [pending, wait] = useState(false);
  const [message, tell] = useState('');
  if (v.role !== 'admin') return null;
  async function change(key: SchoolConnector) {
    if (!person || !grants || pending) return;
    wait(true);
    try {
      const ok = await write({
        kind: 'connector',
        connector: key,
        student: person.id,
        before: grants[key],
        enabled: !grants[key],
      });
      tell(
        ok
          ? l('Updated access for ', 'تغيرت صلاحيات ') + person.name + '.'
          : l('Refresh the roster and try again.', 'حدّث القائمة وحاول مجددًا.'),
      );
    } finally {
      wait(false);
    }
  }
  return (
    <>
      <p>
        {l(
          'Choose which school sources each student can use. School credentials stay with the administrator. Students control sharing on their own calendars.',
          'اختر مصادر المدرسة المتاحة لكل طالب. تبقى بيانات الدخول لدى المشرف ويقرّر الطلاب مشاركة وقتهم.',
        )}
      </p>
      {person && grants ? (
        <>
          <label className="ms-select">
            {l('Student', 'الطالب')}
            <select
              disabled={pending}
              value={person.id}
              onChange={(e) => {
                tell('');
                pick(e.target.value);
              }}
            >
              {v.students.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>
          {connectorIds.map((k) => (
            <Switch
              key={k}
              title={sourceNames(l)[k][0]}
              detail={sourceNames(l)[k][1]}
              value={grants[k]}
              disabled={pending}
              change={() => change(k)}
            />
          ))}
          {message && (
            <small className="ma-soft" role="status">
              {message}
            </small>
          )}
        </>
      ) : (
        <p>
          {l('Link a school roster to start choosing permissions.', 'اربط قائمة الطلاب لتحديد الصلاحيات.')}
        </p>
      )}
      {sample ? (
        <>
          <small className="ma-soft">
            {l(
              'The sample uses a fictional roster. No accounts are connected.',
              'يستخدم العرض صفًا تجريبيًا دون ربط حسابات.',
            )}
          </small>
          {person?.id === 's0' && (
            <button className="ms-action" onClick={() => sample.go('student', 'sources')}>
              {l('See Sam’s school inbox', 'افتح صندوق سام المدرسي')}
              <ArrowRight size={15} />
            </button>
          )}
        </>
      ) : (
        <button className="ms-action" onClick={setup}>
          {l('Manage school connection', 'إدارة الربط المدرسي')}
          <ArrowRight size={15} />
        </button>
      )}
    </>
  );
}

export function StudentSources({ v, l, ar, write, sample }: PersonalProps & { sample?: Sample }) {
  const [edit, open] = useState(false),
    [status, tell] = useState('');
  const [title, set] = useState(''),
    [due, date] = useState(plusDay(v.now.day, 3)),
    [by, hour] = useState('17:00'),
    [effort, estimate] = useState(30);
  const lock = useRef(false);
  const selected = useRef(0);
  const [reading, wait] = useState(false);
  async function choose(file?: File) {
    if (!file || !v.access?.email) return;
    const id = ++selected.current;
    wait(true);
    tell('');
    set('');
    const result = await readNotice(file).catch(() => undefined);
    if (id !== selected.current) return;
    wait(false);
    if (result) set(result);
    else
      tell(
        l(
          'I couldn’t use that subject safely. Type a short task title instead.',
          'تعذّر استخدام العنوان بأمان. اكتب عنوانًا قصيرًا للمهمة.',
        ),
      );
  }
  const valid =
    !!title.trim() &&
    !!by &&
    due >= v.now.day &&
    (due > v.now.day || minute(by) > v.now.minute) &&
    route(title, ar).kind !== 'safety';
  async function add() {
    if (!valid || reading || lock.current || !v.access?.email) return;
    lock.current = true;
    try {
      const ok = await write({
        kind: 'emailTask',
        value: {
          title: title.trim(),
          by: minute(by),
          due,
          minutes: effort,
          url: '',
          subject: 'School email',
        },
      });
      if (ok) {
        open(false);
        tell(l('Added to your private plan.', 'تمت الإضافة إلى خطتك الخاصة.'));
        set('');
      } else
        tell(
          l(
            'Check the due date or whether it’s already in your plan.',
            'راجع الموعد وتأكد من عدم تكرار المهمة.',
          ),
        );
    } finally {
      lock.current = false;
    }
  }
  return (
    <>
      <p>
        {l(
          'Your school decides which sources are available here. Personal appointments and email text stay outside the classroom view.',
          'تحدّد المدرسة المصادر المتاحة. لا يرى الصف المواعيد الشخصية أو نصوص الرسائل.',
        )}
      </p>
      <div className="ms-lines">
        {connectorIds.map((k) => (
          <div className="ms-line" key={k}>
            <span>
              <b>{sourceNames(l)[k][0]}</b>
              <small>{sourceNames(l)[k][1]}</small>
            </span>
            <small>{v.access?.[k] ? l('Allowed', 'متاح') : l('Off', 'مغلق')}</small>
          </div>
        ))}
      </div>
      {v.access?.email && (
        <button
          className="ms-action"
          onClick={() => {
            tell('');
            open(true);
          }}
        >
          <Mail size={15} />
          {l('Review an email notice', 'راجع إشعارًا بريديًا')}
        </button>
      )}
      {sample && (
        <button className="ma-link" onClick={() => sample.go('admin')}>
          {l('Manage as admin', 'إدارة كمشرف')}
          <ArrowRight size={14} />
        </button>
      )}
      {!edit && status && <small role="status">{status}</small>}
      {edit && v.access?.email && (
        <Panel
          title={l('School email', 'البريد المدرسي')}
          ar={ar}
          close={() => {
            selected.current++;
            wait(false);
            tell('');
            open(false);
          }}
        >
          <p>
            {l(
              'Choose one saved email or type the task below. I’ll read only the subject locally. Remove names and check the deadline before saving.',
              'اختر رسالة محفوظة أو اكتب المهمة. أقرأ العنوان فقط على الجهاز. احذف الأسماء وراجع الموعد قبل الحفظ.',
            )}
          </p>
          <form
            className="ma-cv ms-routine"
            onSubmit={(e) => {
              e.preventDefault();
              void add();
            }}
          >
            <label className="ms-mail-file">
              <Mail size={15} />
              {l('Choose an .eml file', 'اختر ملف ‎.eml')}
              <input
                disabled={reading}
                type="file"
                accept=".eml,message/rfc822"
                onChange={(e) => {
                  const file = e.currentTarget.files?.[0];
                  e.currentTarget.value = '';
                  void choose(file);
                }}
              />
            </label>
            {sample && (
              <button
                type="button"
                className="ma-quiet"
                disabled={reading}
                onClick={() => {
                  tell('');
                  set(l('Prepare for the robotics meeting', 'التحضير لاجتماع الروبوتات'));
                  date(plusDay(v.now.day, 3));
                  hour('15:00');
                }}
              >
                {l('Use sample notice', 'استخدم إشعارًا تجريبيًا')}
              </button>
            )}
            <label>
              {l('Task title', 'عنوان المهمة')}
              <input required maxLength={90} value={title} onChange={(e) => set(e.target.value)} />
            </label>
            <div className="ms-pair">
              <label>
                {l('Due date', 'التاريخ')}
                <input
                  required
                  type="date"
                  min={v.now.day}
                  value={due}
                  onChange={(e) => date(e.target.value)}
                />
              </label>
              <label>
                {l('Due time', 'الوقت')}
                <input required type="time" value={by} onChange={(e) => hour(e.target.value)} />
              </label>
            </div>
            <label>
              {l('Minutes', 'دقائق')}
              <input
                required
                type="number"
                min={5}
                max={600}
                value={effort}
                onChange={(e) => estimate(+e.target.value)}
              />
            </label>
            {status && <p role="status">{status}</p>}
            <button className="ma-primary" disabled={!valid || reading}>
              {l('Add to my plan', 'أضف إلى خطتي')}
            </button>
          </form>
        </Panel>
      )}
    </>
  );
}
