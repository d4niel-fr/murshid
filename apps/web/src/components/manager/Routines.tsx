import { useState } from 'react';
import { Flag, Repeat2 } from 'lucide-react';
import {
  arrange,
  clock,
  minute,
  personalItems,
  plusDay,
  priorities,
  priorityOf,
  removable,
  repeatDates,
  weekday,
  type PersonalAction,
  type Priority,
  type Repeat,
  type Student,
  type Work,
} from '@murshid/core/compass';
import { form, Sheet, stamp, Submit, useDesk, val } from './workspace-kit';
import { PlanPreview } from './PlanPreview';
import { priorityLabel } from './priority';
import { patterns, type Pattern } from './routine-request';
import { planImpact } from './proposals';
import { PlanImpact } from './PlanImpact';

function PrioritySelect({ value, choose }: { value: Priority; choose: (value: Priority) => void }) {
  const { l, ar } = useDesk();
  return (
    <label>
      {l('Priority', 'الأولوية')}
      <select value={value} onChange={(e) => choose(e.target.value as Priority)}>
        {priorities.map((p) => (
          <option value={p} key={p}>
            {priorityLabel(p, ar)}
          </option>
        ))}
      </select>
    </label>
  );
}
export function PriorityMark({ v, task }: { v: Student; task: Work }) {
  const { ar } = useDesk();
  const value = priorityOf(v.journal, task);
  if (value === 'medium') return null;
  return (
    <span className="priority-mark" data-priority={value}>
      <Flag size={13} />
      {priorityLabel(value, ar)}
    </span>
  );
}
export function WorkPriority({ v, task }: { v: Student; task: Work }) {
  const { l, notice } = useDesk();
  const before = priorityOf(v.journal, task);
  const [change, set] = useState<{ before: Priority; value: Priority }>();
  return (
    <div className="work-priority">
      <PrioritySelect
        value={change?.value ?? before}
        choose={(value) => set(value === before ? undefined : { value, before })}
      />
      {change ? (
        <PlanPreview
          key={change.before + change.value}
          v={v}
          proposal={{ kind: 'priority', id: task.id, ...change }}
          onReset={() => set(undefined)}
          afterApply={() => {
            set(undefined);
            notice(
              l(
                'Priority saved. Undo in Recent changes.',
                'حُفظت الأولوية. يمكنك التراجع من التعديلات الأخيرة.',
              ),
            );
          }}
        />
      ) : (
        <small>
          {l(
            'Flexible work can move. Deadlines stay fixed.',
            'يمكن نقل العمل المرن. لا تتغير مواعيد التسليم.',
          )}
        </small>
      )}
    </div>
  );
}

const days = [1, 2, 3, 4, 5, 6, 7];
export function PersonalTask({ v }: { v: Student }) {
  const { l, ar, send, notice, close, go, busy, routineDraft: seed } = useDesk();
  const [priority, setPriority] = useState<Priority>(seed?.priority ?? 'medium');
  const [pattern, setPattern] = useState<Pattern>(seed?.pattern ?? 'once');
  const [first, setFirst] = useState(seed?.first ?? plusDay(v.now.day, 2));
  const [end, setEnd] = useState(seed?.end ?? '');
  const [picked, select] = useState<number[]>(seed?.picked ?? []);
  const [draft, review] = useState<PersonalAction>();
  const [error, fail] = useState('');
  const initial = first || v.now.day;
  const until = end || plusDay(initial, 28);
  const weekDay = weekday(initial);
  const rule: Repeat | undefined =
    pattern === 'once'
      ? undefined
      : {
          days:
            pattern === 'daily'
              ? days
              : pattern === 'weekdays'
                ? days.slice(0, 5)
                : pattern === 'custom'
                  ? [...new Set([weekDay, ...picked])]
                  : [weekDay],
          interval: pattern === 'alternate' ? 2 : 1,
          until,
        };
  const dates = rule && first ? repeatDates(first, rule) : [];
  const items = draft && personalItems(v.journal, draft, v.now, 'preview');
  const result = items && arrange(v.journal, [...v.jobs, ...items], v.now);
  const impact = result && planImpact(arrange(v.journal, v.jobs, v.now).blocks, result.blocks);
  async function save(action: PersonalAction) {
    if (await send(action)) {
      close();
      go('home');
      notice(
        action.repeat
          ? l(
              'Repeating work added. Manage each date in Work.',
              'أُضيفت المهام المتكررة. أدر التواريخ من مهامك.',
            )
          : l('I checked your free time.', 'تحقّقت من وقتك المتاح.'),
      );
    }
  }
  return (
    <Sheet title={l('Personal task', 'مهمة شخصية')}>
      <form
        hidden={!!draft}
        className={draft ? 'routine-hidden' : ''}
        onSubmit={form(async (f) => {
          const value = {
            title: val(f, 'title'),
            subject: val(f, 'subject'),
            due: val(f, 'due'),
            by: minute(val(f, 'by')),
            minutes: +val(f, 'minutes'),
            url: val(f, 'url'),
          };
          const action: PersonalAction = { kind: 'own', value, priority, ...(rule ? { repeat: rule } : {}) };
          if (!value.title || (value.url && !/^https:\/\//i.test(value.url)))
            return fail(l('Use a title and an optional HTTPS link.', 'أضف عنوانًا ورابطًا آمنًا اختياريًا.'));
          if (value.due === v.now.day && value.by <= v.now.minute)
            return fail(
              l('That deadline has passed. Choose a later time.', 'اختر موعدًا لاحقًا، فقد مضى هذا الوقت.'),
            );
          if (rule && dates.length < 2)
            return fail(
              l('Choose an end date that includes a second deadline.', 'اختر نهاية تشمل تكرارًا ثانيًا.'),
            );
          if (!personalItems(v.journal, action, v.now, 'preview'))
            return fail(
              l(
                'Check for a matching task and deadline. Keep your list within 300 tasks.',
                'تحقق من عدم تكرار المهمة وموعدها. الحد ٣٠٠ مهمة.',
              ),
            );
          fail('');
          if (rule) review(action);
          else await save(action);
        })}
      >
        <label>
          {l('What needs doing?', 'ما المهمة؟')}
          <input name="title" required maxLength={100} defaultValue={seed?.title} />
        </label>
        <div className="pair">
          <label>
            {rule ? l('First deadline', 'أول تسليم') : l('By', 'تاريخ الإنجاز')}
            <input
              type="date"
              name="due"
              min={v.now.day}
              required
              value={first}
              onChange={(e) => setFirst(e.target.value)}
            />
          </label>
          <label>
            {l('Time', 'الوقت')}
            <input type="time" name="by" defaultValue={clock(seed?.by ?? 1200)} required />
          </label>
        </div>
        <div className="pair">
          <label>
            {l('Minutes', 'الدقائق')}
            <input
              type="number"
              name="minutes"
              min={5}
              max={600}
              defaultValue={seed?.minutes ?? 45}
              required
            />
          </label>
          <PrioritySelect value={priority} choose={setPriority} />
        </div>
        <div className={rule ? 'pair repeat-fields' : ''}>
          <label>
            {l('Repeat', 'التكرار')}
            <select
              value={pattern}
              onChange={(e) => {
                const next = e.target.value as Pattern;
                if (next === 'weekdays' && weekDay > 5) setFirst(plusDay(initial, 8 - weekDay));
                setPattern(next);
              }}
            >
              {patterns.map((key, i) => (
                <option value={key} key={key}>
                  {
                    [
                      l('Does not repeat', 'مرة واحدة'),
                      l('Every day', 'كل يوم'),
                      l('Monday to Friday', 'الاثنين إلى الجمعة'),
                      l('Every week', 'كل أسبوع'),
                      l('Every two weeks', 'كل أسبوعين'),
                      l('Custom', 'مخصص'),
                    ][i]
                  }
                </option>
              ))}
            </select>
          </label>
          {rule && (
            <label>
              {l('Repeat until', 'حتى تاريخ')}
              <input
                type="date"
                required
                min={plusDay(initial, 1)}
                max={plusDay(initial, 366)}
                value={until}
                onChange={(e) => setEnd(e.target.value)}
              />
            </label>
          )}
        </div>
        {pattern === 'custom' && (
          <div className="routine-days" role="group" aria-label={l('Repeat on', 'أيام التكرار')}>
            {days.map((day) => (
              <button
                key={day}
                type="button"
                aria-pressed={rule?.days.includes(day)}
                disabled={day === weekDay}
                onClick={() =>
                  select(picked.includes(day) ? picked.filter((x) => x !== day) : [...picked, day])
                }
              >
                {new Date('2026-12-' + (20 + day) + 'T12:00Z').toLocaleDateString(ar ? 'ar-AE' : 'en-GB', {
                  weekday: 'short',
                  timeZone: 'UTC',
                })}
              </button>
            ))}
          </div>
        )}
        {rule && (
          <small aria-live="polite">
            {pattern === 'weekdays' && weekDay > 5
              ? l('Choose a Monday–Friday start.', 'اختر يومًا من الاثنين إلى الجمعة.')
              : dates.length +
                l(' deadlines · ', ' مواعيد · ') +
                dates
                  .slice(0, 3)
                  .map((d) => stamp(d, ar))
                  .join(' · ') +
                (dates.length > 3 ? ' …' : '')}
          </small>
        )}
        <details>
          <summary>{l('Subject & materials', 'المادة والمرفقات')}</summary>
          <label>
            {l('Subject', 'المادة')}
            <input name="subject" maxLength={60} />
          </label>
          <label>
            {l('Material link (optional)', 'رابط المواد (اختياري)')}
            <input name="url" type="url" maxLength={1200} />
          </label>
        </details>
        {error && (
          <p className="flag" role="alert">
            {error}
          </p>
        )}
        <Submit>{rule ? l('Review dates', 'راجع المواعيد') : l('Find time', 'ابحث عن وقت')}</Submit>
      </form>
      {draft && (
        <div className="stack routine-review">
          <strong>
            <Repeat2 size={17} /> {draft.value.title} · {priorityLabel(priority, ar)}
          </strong>
          {items && result ? (
            <>
              <p>
                {items.length}
                {l(' deadlines, ', ' مواعيد، ')}
                {draft.value.minutes}
                {l(
                  ' min each. The next 31 days are scheduled now.',
                  ' د لكل مهمة. تُجدوَل الأيام الـ٣١ القادمة الآن.',
                )}
              </p>
              <div className="routine-dates">
                {items.map((w) => {
                  const block = result.blocks.find((b) => b.task.id === w.id);
                  return (
                    <div className="line" key={w.id}>
                      <bdi>
                        {stamp(w.due, ar)} · {clock(w.by)}
                      </bdi>
                      <small>
                        {block
                          ? l('Start ', 'البداية ') + stamp(block.date, ar) + ' · ' + clock(block.at)
                          : w.due > plusDay(v.now.day, 30)
                            ? l('Later', 'لاحقًا')
                            : l('Needs time', 'تحتاج وقتًا')}
                      </small>
                    </div>
                  );
                })}
              </div>
              {impact && <PlanImpact moved={impact.moved} />}
              {result.shortfalls.length > 0 && (
                <p className="flag" role="status">
                  {l('Time is tight. Review in Today after saving.', 'الوقت ضيق. راجع «اليوم» بعد الحفظ.')}
                  {result.shortfalls.slice(0, 3).map((c) => (
                    <span key={c.task.id}>
                      {' '}
                      {c.task.title} · {stamp(c.task.due, ar)} · {c.minutes}
                      {l(' min short', ' د تنقصك')}
                    </span>
                  ))}
                </p>
              )}
            </>
          ) : (
            <p role="alert">{l('Work changed. Check your dates.', 'تغيّرت المهام. راجع التواريخ.')}</p>
          )}
          <div className="row">
            <button className="primary" disabled={!items || busy} onClick={() => save(draft)}>
              {l('Add series', 'إضافة السلسلة')}
            </button>
            <button onClick={() => review(undefined)}>{l('Edit dates', 'عدّل التواريخ')}</button>
          </div>
        </div>
      )}
    </Sheet>
  );
}

export function SeriesActions({ v, task }: { v: Student; task: Work }) {
  const { l, ar, send, busy, focus } = useDesk();
  const [decision, choose] = useState<'skip' | 'stop'>();
  if (!task.series) return null;
  const list = v.journal.personal.filter(
    (t) => t.series?.id === task.series?.id && t.due >= task.due && removable(v.journal, t, v.now.day),
  );
  const active = list.some((w) => w.id === focus.activeId);
  if (!list.length && v.journal.progress[task.id]) return null;
  if (decision)
    return (
      <div className="routine-confirm">
        <p>
          {decision === 'skip'
            ? l('Skip only ', 'تخطّ فقط ') + stamp(task.due, ar) + '?'
            : l('Remove unstarted dates from ', 'حذف المواعيد التي لم تبدأ من ') +
              stamp(task.due, ar) +
              ' (' +
              list.length +
              ')' +
              (ar ? '؟' : '?')}
        </p>
        <small>
          {l(
            'Saved minutes and completed work stay in your history.',
            'تبقى الدقائق المسجلة والمهام المكتملة في سجلك.',
          )}
        </small>
        <div className="row">
          <button
            className="primary"
            disabled={busy || (decision === 'stop' ? active : focus.activeId === task.id)}
            onClick={async () => {
              if (
                await send(
                  { kind: decision === 'stop' ? 'stopRepeat' : 'remove', id: task.id },
                  l('Repeating work updated.', 'عُدّلت المهام المتكررة.'),
                )
              )
                choose(undefined);
            }}
          >
            {decision === 'skip' ? l('Confirm skip', 'تأكيد التخطي') : l('Stop repeating', 'إيقاف التكرار')}
          </button>
          <button onClick={() => choose(undefined)}>{l('Keep dates', 'أبقِ المواعيد')}</button>
        </div>
      </div>
    );
  return (
    <div className="row">
      {!v.journal.progress[task.id] && (
        <button disabled={focus.activeId === task.id} onClick={() => choose('skip')}>
          {l('Skip this date', 'تخطّ هذا الموعد')}
        </button>
      )}
      {!!list.length && (
        <button disabled={active} onClick={() => choose('stop')}>
          {l('End series', 'إنهاء التكرار')}
        </button>
      )}
    </div>
  );
}
