import { useState } from 'react';
import { clock, dayKinds, minute, type DayPart } from '@murshid/core/compass';
import { dayLabel, now, student } from '@/components/judges/week';
import { dates, titleFor } from '../../plan';
import { ClayButton } from '../controls';
import { LockKeyhole, Pencil, Plus, Trash2 } from '../glyphs';
import type { PersonalProps } from '../ports';
import { routineCandidate } from './model';
import { changed, Editor, Heading, Impact, LinkRow, Select, TimeInput, TimeRange } from './shared';

type Entry = { part: DayPart; version: string | null };
const everyDay = [1, 2, 3, 4, 5, 6, 7];

function RoutineForm({
  entry,
  close,
  week,
  l,
  ar,
  pending,
  write,
}: PersonalProps & { entry: Entry; close: () => void }) {
  const [part, set] = useState(entry.part);
  const [remove, confirm] = useState(false);
  const exists = student(week).journal.routine?.some((p) => p.id === part.id);
  const candidate = routineCandidate(week, part, remove, entry.version);
  const changes = changed(week, candidate);
  const names = {
    breakfast: l('Breakfast', 'الفطور'),
    lunch: l('Lunch', 'الغداء'),
    dinner: l('Dinner', 'العشاء'),
    family: l('Family time', 'وقت العائلة'),
    commute: l('Travel', 'التنقل'),
    activity: l('Extracurricular', 'نشاط لامنهجي'),
    rest: l('Rest', 'الراحة'),
    personal: l('Personal time', 'وقت شخصي'),
  };
  const toggle = (day: number) =>
    set({
      ...part,
      days: part.days.includes(day) ? part.days.filter((d) => d !== day) : [...part.days, day].sort(),
    });
  return (
    <Editor
      l={l}
      close={close}
      title={remove ? l('Remove this time?', 'إزالة هذا الوقت؟') : l('Protect this time', 'احجز هذا الوقت')}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (pending || !candidate || changes?.blocked) return;
          write(
            candidate,
            remove
              ? l('Removed the routine and updated your week.', 'أزلت الموعد وحدّثت أسبوعك.')
              : l('Saved your routine and updated your week.', 'حفظت روتينك وحدّثت أسبوعك.'),
          );
          close();
        }}
      >
        {remove ? (
          <p>
            <bdi>{titleFor(entry.part.label, ar)}</bdi> · <TimeRange {...entry.part} ar={ar} />
          </p>
        ) : (
          <>
            <Select
              title={l('Type', 'النوع')}
              value={part.kind}
              set={(value) => {
                const kind = value as DayPart['kind'];
                set({ ...part, kind, label: names[kind] });
              }}
            >
              {dayKinds.map((kind) => (
                <option key={kind} value={kind}>
                  {names[kind]}
                </option>
              ))}
            </Select>
            <label>
              {l('Private name', 'الاسم الخاص')}
              <input
                required
                maxLength={80}
                dir="auto"
                value={part.label}
                onChange={(event) => set({ ...part, label: event.currentTarget.value })}
              />
            </label>
            <div className="personal-pair">
              <TimeInput
                title={l('Starts', 'البداية')}
                value={Number.isFinite(part.start) ? clock(part.start) : ''}
                set={(value) => set({ ...part, start: value ? minute(value) : NaN })}
              />
              <TimeInput
                title={l('Ends', 'النهاية')}
                value={Number.isFinite(part.end) ? clock(part.end % 1440) : ''}
                set={(value) => set({ ...part, end: value ? minute(value) || 1440 : NaN })}
              />
            </div>
            <fieldset>
              <legend>{l('Repeat on', 'يتكرر في')}</legend>
              <div className="personal-repeat">
                {everyDay.map((day) => {
                  const name = dayLabel(dates[day - 1], ar);
                  return (
                    <button
                      type="button"
                      aria-label={name}
                      key={day}
                      aria-pressed={part.days.includes(day)}
                      onClick={() => toggle(day)}
                    >
                      {ar ? name : name.slice(0, 3)}
                    </button>
                  );
                })}
              </div>
            </fieldset>
            {part.kind === 'activity' && (
              <p>
                {l(
                  'With broad reasons on, teachers may see “extracurriculars”. The name stays private.',
                  'عند السماح بالأسباب العامة قد يرى المعلم «أنشطة لامنهجية». يبقى الاسم خاصًا.',
                )}
              </p>
            )}
          </>
        )}
        {!candidate && (
          <p role="alert">
            {l(
              'Check the name, choose at least one day and avoid overlapping another commitment. Split overnight hours at midnight.',
              'تحقق من الاسم، واختر يومًا على الأقل دون تعارض مع موعد آخر. اقسم الفترات الليلية عند منتصف الليل.',
            )}
          </p>
        )}
        <Impact changes={changes} ar={ar} l={l} />
        <div className="personal-actions">
          <ClayButton
            type="submit"
            tone={remove ? 'danger' : 'primary'}
            disabled={pending || !candidate || changes?.blocked}
          >
            {remove ? l('Confirm removal', 'تأكيد الإزالة') : l('Save routine', 'احفظ الروتين')}
          </ClayButton>
          {exists && (
            <ClayButton
              tone="quiet"
              icon={remove ? undefined : <Trash2 size={16} />}
              onClick={() => confirm(!remove)}
            >
              {remove ? l('Cancel', 'إلغاء') : l('Remove time', 'إزالة الوقت')}
            </ClayButton>
          )}
        </div>
      </form>
    </Editor>
  );
}

export function Routine(props: PersonalProps) {
  const { l, ar, week, openDay, navigate, pending } = props;
  const { routine, routineVersion } = student(week).journal;
  const [entry, edit] = useState<Entry>();
  const start = (part?: DayPart) =>
    edit({
      part: part
        ? { ...part, label: titleFor(part.label, ar) }
        : {
            id: crypto.randomUUID(),
            kind: 'rest',
            label: l('Rest', 'الراحة'),
            start: 1020,
            end: 1050,
            days: everyDay,
          },
      version: routineVersion ?? null,
    });
  return (
    <>
      <Heading
        title={l('Time for you', 'وقتك الخاص')}
        icon="routine"
        action={
          <ClayButton icon={<Plus size={18} tone="graphite" />} onClick={() => start()} disabled={pending}>
            {l('Protect a time', 'احجز وقتًا')}
          </ClayButton>
        }
      >
        {l('Study sessions fit around these times.', 'تُجدول جلسات الدراسة حول هذه المواعيد.')}
      </Heading>
      <div className="personal-layout">
        <section>
          <div className="personal-section">
            <h2>{l('Every week', 'كل أسبوع')}</h2>
            <small>{l('Dubai time', 'بتوقيت دبي')}</small>
          </div>
          {[...(routine ?? [])]
            .sort((a, b) => a.start - b.start)
            .map((item) => (
              <button
                type="button"
                className="personal-routine"
                disabled={pending}
                key={item.id}
                onClick={() => start(item)}
              >
                <span>
                  <b dir="auto">{titleFor(item.label, ar)}</b>
                  <small>
                    {item.days.length === 7
                      ? l('Every day', 'كل يوم')
                      : item.days.join() === '1,2,3,4,5'
                        ? l('Monday to Friday', 'الاثنين إلى الجمعة')
                        : item.days.join() === '2,3,4,5,6,7'
                          ? l('Except Monday', 'ما عدا الاثنين')
                          : item.days.map((day) => dayLabel(dates[day - 1], ar)).join(' · ')}
                  </small>
                </span>
                <TimeRange {...item} ar={ar} />
                <Pencil size={18} />
              </button>
            ))}
          {!routine?.length && (
            <p className="personal-empty">
              {l('Protect your first recurring time above.', 'اختر وقتًا متكررًا من الأعلى.')}
            </p>
          )}
        </section>
        <aside>
          <section className="personal-study-note">
            <LockKeyhole size={21} />
            <h2>{l('Only you see this list', 'هذه القائمة لك فقط')}</h2>
            <p>
              {l(
                'Use sample details. You’ll see any study sessions that move before you save.',
                'استخدم بيانات تجريبية. ستظهر جلسات الدراسة التي يتغير وقتها قبل الحفظ.',
              )}
            </p>
          </section>
          <div>
            <LinkRow icon="calendar" title={l('View calendar', 'اعرض التقويم')} go={() => openDay(now.day)} />
            <LinkRow
              icon="privacy"
              title={l('Sharing settings', 'إعدادات المشاركة')}
              go={() => navigate('sharing')}
            />
          </div>
        </aside>
      </div>
      {entry && <RoutineForm {...props} entry={entry} close={() => edit(undefined)} />}
    </>
  );
}
