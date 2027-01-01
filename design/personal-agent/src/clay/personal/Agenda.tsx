import { useState } from 'react';
import { type Hold } from '@murshid/core/compass';
import { dayLabel, now, student } from '@/components/judges/week';
import {
  calendarDay,
  dates,
  formatDay,
  grouped,
  hasDeadline,
  range,
  schedule,
  time,
  titleFor,
  type EventRun,
} from '../../plan';
import { ClayButton } from '../controls';
import { ArrowRight, ChevronDown, ChevronUp, Download, LockKeyhole, Plus, Undo2 } from '../glyphs';
import type { PersonalProps } from '../ports';
import { EventEditor, MoveEditor } from './Editors';
import { agenda, studyCalendar, studyMinutes } from './model';
import { Due, Heading, LinkRow, Proposal, TimeRange } from './shared';

export function Days({ ar, l, pick, week, day }: PersonalProps) {
  const saved = schedule(week);
  return (
    <div className="personal-days" role="group" aria-label={l('Choose a day', 'اختر اليوم')}>
      {dates.map((date, i) => {
        const name = dayLabel(date, ar);
        const hasStudy = saved.some((slot) => slot.date === date);
        return (
          <button
            key={date}
            type="button"
            aria-pressed={date === day}
            aria-current={date === now.day ? 'date' : undefined}
            aria-label={
              name + ' ' + formatDay(date, ar) + (hasStudy ? l(' · Saved study', ' · دراسة محفوظة') : '')
            }
            onClick={() => pick(date)}
          >
            <span>{ar ? name : name.slice(0, 3)}</span>
            <span>{ar ? ['ن', 'ث', 'ر', 'خ', 'ج', 'س', 'ح'][i] : name[0]}</span>
            <b data-study={hasStudy || undefined}>{calendarDay(date)}</b>
          </button>
        );
      })}
    </div>
  );
}

type Item = ReturnType<typeof agenda>[number];
function Details({
  item,
  edit,
  move,
  props,
}: {
  item: Item;
  edit: (hold: Hold) => void;
  move: (run: EventRun) => void;
  props: PersonalProps;
}) {
  const { ar, l, navigate, pending, week } = props;
  const { run, kind, editable } = item;
  return (
    <div className="personal-details">
      {run.task ? (
        <>
          {hasDeadline(week, run.task) && run.due && run.by !== undefined && (
            <Due date={run.due} by={run.by} ar={ar} l={l} />
          )}
          {run.slots.map((slot, index) => {
            const pause = index ? slot.at - run.slots[index - 1].end : 0;
            return (
              <div key={slot.at}>
                {pause > 0 && (
                  <small>
                    {pause}
                    {l(' min break', ' دقائق استراحة')}
                  </small>
                )}
                <p>
                  {l('Study', 'دراسة')} · <TimeRange start={slot.at} end={slot.end} ar={ar} />
                </p>
              </div>
            );
          })}
          <ClayButton compact tone="secondary" disabled={pending} onClick={() => move(run)}>
            {l('Move study time', 'نقل وقت الدراسة')}
          </ClayButton>
        </>
      ) : (
        <>
          <p>
            {run.end - run.start}
            {l(' min kept free from study.', ' دقيقة محفوظة خارج المذاكرة.')}
          </p>
          {kind === 'routine' && (
            <ClayButton compact tone="secondary" onClick={() => navigate('routine')}>
              {l('Edit routine', 'تعديل الروتين')}
            </ClayButton>
          )}
          {kind === 'class' && (
            <ClayButton compact tone="secondary" onClick={() => navigate('connectors')}>
              {l('School calendar', 'تقويم المدرسة')}
            </ClayButton>
          )}
          {editable && !item.earlier && (
            <ClayButton compact tone="secondary" disabled={pending} onClick={() => edit(editable)}>
              {l('Edit event', 'تعديل الموعد')}
            </ClayButton>
          )}
        </>
      )}
    </div>
  );
}

function DayList(props: PersonalProps) {
  const { week, day, l, ar, pending, navigate } = props;
  const [show, earlier] = useState(false);
  const [selected, select] = useState<Item>();
  const [moving, move] = useState<EventRun>();
  const [editing, edit] = useState<Hold>();
  const data = agenda(week, day);
  const past = data.filter((item) => item.earlier);
  const future = data.filter((item) => !item.earlier);
  const labels = {
    study: l('Study', 'مذاكرة'),
    routine: l('Daily routine', 'روتين يومي'),
    class: l('School calendar', 'تقويم المدرسة'),
    personal: l('Private event', 'موعد خاص'),
  };
  function row(item: Item, i: number) {
    const { run, kind } = item;
    const open =
      selected?.run.start === run.start && selected.run.title === run.title && selected.kind === kind;
    return (
      <div
        className="personal-event"
        key={run.start + '-' + i}
        data-kind={kind}
        data-past={item.earlier || undefined}
      >
        <button type="button" aria-expanded={open} onClick={() => select(open ? undefined : item)}>
          <span className="personal-clock" dir="ltr">
            <strong>{time(run.start, ar)}</strong>
            <small>{time(run.end % 1440, ar)}</small>
          </span>
          <span className="personal-event-face">
            <span>
              <b dir="auto">{titleFor(run.title, ar)}</b>
              <small>
                {labels[kind]}
                {run.task ? ' · ' + studyMinutes(run) + l(' min', ' دقيقة') : null}
              </small>
            </span>
            {!run.task && <LockKeyhole size={16} />}
            {open ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
          </span>
        </button>
        {open && <Details {...{ item, edit, move, props }} />}
      </div>
    );
  }
  return (
    <section className="personal-agenda">
      <div className="personal-section">
        <h2>
          {dayLabel(day, ar)}
          <span> · {formatDay(day, ar)}</span>
        </h2>
        <small>{l('Saved calendar', 'التقويم المحفوظ')}</small>
      </div>
      {!!past.length && (
        <button
          className="personal-earlier"
          type="button"
          aria-expanded={show}
          onClick={() => earlier(!show)}
        >
          {show ? <ChevronUp size={17} /> : <ChevronDown size={17} />}
          {show
            ? l('Hide earlier events', 'إخفاء المواعيد السابقة')
            : l('Earlier today', 'سابقًا اليوم') + ' · ' + past.length}
        </button>
      )}
      {show && past.map(row)}
      {day === now.day && (
        <div className="personal-now">
          {l('Now', 'الآن')} <bdi dir="ltr">{time(now.minute, ar)}</bdi>
        </div>
      )}
      {future.map(row)}
      {!future.length && (
        <p className="personal-empty">
          {past.length
            ? l('Nothing else scheduled today.', 'لا مواعيد أخرى اليوم.')
            : l('This day is clear.', 'هذا اليوم متاح.')}
        </p>
      )}
      <div className="personal-actions">
        <ClayButton tone="quiet" compact icon={<Plus size={17} />} onClick={() => navigate('assignments')}>
          {l('Plan study time', 'خطط للمذاكرة')}
        </ClayButton>
        {!!week.undo.length && (
          <ClayButton
            disabled={pending}
            compact
            tone="quiet"
            icon={<Undo2 size={17} />}
            onClick={props.onUndo}
          >
            {l('Undo last change', 'تراجع عن آخر تغيير')}
          </ClayButton>
        )}
      </div>
      {editing && <EventEditor {...props} before={editing} close={() => edit(undefined)} />}
      {moving && <MoveEditor {...props} run={moving} close={() => move(undefined)} />}
    </section>
  );
}

export function StudyFile({ week, ar, l, navigate }: PersonalProps) {
  const ics = studyCalendar(week, ar);
  return (
    <div className="personal-file">
      {ics && (
        <>
          <ClayButton
            tone="secondary"
            compact
            icon={<Download size={17} />}
            onClick={() => {
              const url = URL.createObjectURL(new Blob([ics], { type: 'text/calendar;charset=utf-8' }));
              const link = document.createElement('a');
              link.href = url;
              link.download = 'Murshid-study.ics';
              document.body.appendChild(link);
              link.click();
              link.remove();
              window.setTimeout(() => URL.revokeObjectURL(url), 60000);
            }}
          >
            {l('Download study .ics', 'تنزيل تقويم الدراسة ‎.ics')}
          </ClayButton>
          <small>
            {l('Only saved study sessions and their titles.', 'جلسات الدراسة المحفوظة وعناوينها فقط.')}
          </small>
        </>
      )}
      <LinkRow
        icon="files"
        title={l('Study plan document', 'مستند خطة الدراسة')}
        go={() => navigate('week-file')}
      />
    </div>
  );
}

function Schedule(props: PersonalProps) {
  const { day, week, page, ar, l, openDay, pending, navigate } = props;
  const [adding, add] = useState(false);
  const today = page === 'today';
  const { prefs } = student(week).journal;
  const next = grouped(schedule(week)).find((run) => run.date >= day);
  const title = today
    ? l('This afternoon', 'بعد الظهر')
    : formatDay(dates[0], ar) + ' – ' + formatDay(dates[6], ar);
  return (
    <>
      <Heading
        icon={today ? 'today' : 'calendar'}
        title={title}
        action={
          <ClayButton tone="secondary" icon={<Plus size={18} />} disabled={pending} onClick={() => add(true)}>
            {l('Add event', 'أضف موعدًا')}
          </ClayButton>
        }
      >
        {today ? (
          <>
            {dayLabel(day, ar)} · {formatDay(day, ar)} ·{' '}
          </>
        ) : null}
        {l('Dubai time', 'بتوقيت دبي')}
      </Heading>
      {!today && <Days {...props} />}
      <div className="personal-layout">
        <DayList {...props} key={day + ':' + week.revision} />
        <aside>
          <Proposal {...props} />
          {!props.offer && next && (
            <section className="personal-study-note">
              <small>{l('Next study session', 'جلسة الدراسة التالية')}</small>
              <h2 dir="auto">{titleFor(next.title, ar)}</h2>
              <p>
                {dayLabel(next.date, ar)} · <TimeRange {...next} ar={ar} />
              </p>
              <small>
                {studyMinutes(next)}
                {l(' min of study', ' دقيقة دراسة')}
                {next.end - next.start > studyMinutes(next) &&
                  ' · ' +
                    (next.end - next.start - studyMinutes(next)) +
                    l(' min of breaks', ' دقائق استراحة')}
              </small>
            </section>
          )}
          <div>
            {today && (
              <LinkRow icon="calendar" title={l('Open calendar', 'افتح التقويم')} go={() => openDay(day)} />
            )}
            <LinkRow
              icon="insights"
              title={l('Explore free time', 'استكشف وقت الفراغ')}
              hint={l('Study hours', 'ساعات المذاكرة') + ' · ' + range(prefs.start, prefs.end, ar)}
              go={() => navigate('insights')}
            />
            <LinkRow
              icon="routine"
              title={l('Manage routine', 'إدارة الروتين')}
              go={() => navigate('routine')}
            />
          </div>
          {!today && <StudyFile {...props} />}
          <ClayButton tone="quiet" compact onClick={() => props.focus()}>
            {l('Ask Murshid', 'اسأل مرشد')}
            <ArrowRight size={17} className="next" />
          </ClayButton>
        </aside>
      </div>
      {adding && <EventEditor {...props} close={() => add(false)} />}
    </>
  );
}

export function Today(props: PersonalProps) {
  return <Schedule {...props} day={now.day} />;
}

export function Week(props: PersonalProps) {
  return <Schedule {...props} day={dates.includes(props.day) ? props.day : now.day} />;
}
