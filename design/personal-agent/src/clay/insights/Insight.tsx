'use client';

import { useMemo, useState, type KeyboardEvent } from 'react';
import { dayLabel, type Week } from '@/components/judges/week';
import { calendarDay, dates, formatDay, range, type Offer } from '../../plan';
import { ClayIconButton } from '../controls';
import { ChevronDown, Maximize2 } from '../glyphs';
import { ClayIcon, type ClayIconName } from '../icons';
import { longestOpening, timeRows, weekScale } from './chart';
import {
  atTime,
  duration,
  insightDay,
  insightValue,
  insightViews,
  localNumber,
  minutesFor,
  previewFirst,
  taskName,
  taskRows,
  type InsightData,
  type InsightDay,
  type InsightPart,
  type InsightTask,
} from './data';
import { parseInsight, type InsightSpec } from './spec';
import css from './insights.module.css';

export type InsightProps = {
  week: Week;
  spec: InsightSpec;
  ar: boolean;
  offer?: Offer;
  expanded?: boolean;
  preview?: boolean;
  onExpand?: (current: InsightSpec, preview: boolean) => void;
};

type ViewProps = Pick<InsightProps, 'spec' | 'ar' | 'expanded'> & { data: InsightData };
type InteractiveProps = ViewProps & { change: (next: InsightSpec) => void };
type Kind = InsightPart['kind'];

const shortDays = ['اثنين', 'ثلاثاء', 'أربعاء', 'خميس', 'جمعة', 'سبت', 'أحد'];
const metrics = ['study', 'free'] as const;
const categories = [...metrics, 'break', 'busy'] as const;
const icon: Record<InsightSpec['kind'], ClayIconName> = {
  week: 'insights',
  timeline: 'routine',
  workload: 'tasks',
  deadlines: 'calendar',
};

function localized(text: string, ar: boolean) {
  return text.replace(/\d/g, (digit) => localNumber(Number(digit), ar));
}
function period(start: number, end: number, ar: boolean) {
  return localized(range(start, end, ar), ar);
}
function partName(kind: Kind, ar: boolean) {
  return {
    study: ar ? 'دراسة' : 'Study',
    free: ar ? 'وقت متاح' : 'Open',
    break: ar ? 'استراحة' : 'Break',
    busy: ar ? 'محجوز' : 'Busy',
  }[kind];
}
function dayName(i: number, ar: boolean) {
  return ar ? shortDays[i] : dayLabel(dates[i], false).slice(0, 3);
}

function moveBetweenDays(event: KeyboardEvent<HTMLDivElement>, ar: boolean) {
  const { currentTarget, target, key, altKey, ctrlKey, metaKey } = event;
  if (altKey || ctrlKey || metaKey || !(target instanceof HTMLButtonElement)) return;
  const buttons = Array.from(currentTarget.querySelectorAll('button'));
  const index = buttons.indexOf(target);
  if (index < 0) return;
  let to = index;
  if (key === 'Home') to = 0;
  else if (key === 'End') to = buttons.length - 1;
  else if (key === 'ArrowLeft' || key === 'ArrowRight') to += (key === 'ArrowLeft') === ar ? 1 : -1;
  else return;
  event.preventDefault();
  const next = buttons[(to + buttons.length) % buttons.length];
  if (next !== target) {
    next.focus();
    next.click();
  }
}

function Pebble({ kind }: { kind: Kind }) {
  return <span className={css.pebble} data-kind={kind} aria-hidden="true" />;
}

function Breakdown({ data, day, ar }: { data: InsightData; day: InsightDay; ar: boolean }) {
  return (
    <ol className={css.parts} aria-label={ar ? 'تفاصيل الفترات' : 'Exact times'}>
      {day.parts.map((part) => (
        <li key={part.start} data-kind={part.kind}>
          <Pebble kind={part.kind} />
          <span>
            <bdi>{part.kind === 'study' ? taskName(data.tasks[part.task], ar) : partName(part.kind, ar)}</bdi>
            <bdi className={css.range}>{period(part.start, part.end, ar)}</bdi>
          </span>
          <span>{duration(part.end - part.start, ar)}</span>
        </li>
      ))}
    </ol>
  );
}

type DayChartProps = { day: InsightDay; ar: boolean };

// The colored areas are decorative duplicates of the readable session list.
function Ribbon({ day, ar }: DayChartProps) {
  return (
    <div aria-hidden="true">
      <div className={css.ribbon}>
        {day.parts.map((part) => (
          <span
            key={part.start}
            className={css.clay}
            data-kind={part.kind}
            style={{ flexGrow: part.end - part.start }}
          />
        ))}
      </div>
      <div className={css.axis}>
        <bdi>{atTime(day.start, ar)}</bdi>
        <bdi>{atTime(day.end, ar)}</bdi>
      </div>
    </div>
  );
}

function Timeline({ day, ar }: DayChartProps) {
  return (
    <div className={css.timeline}>
      <div aria-hidden="true">
        {timeRows(day).map((row) => (
          <div className={css.hour} key={row.start}>
            <div className={css.axis}>
              {row.end - row.start < row.step ? (
                <bdi>{period(row.start, row.end, ar)}</bdi>
              ) : (
                <>
                  <bdi>{atTime(row.start, ar)}</bdi>
                  <bdi>{atTime(row.end, ar)}</bdi>
                </>
              )}
            </div>
            <div className={css.row}>
              {row.parts.map((part, i) => (
                <span
                  key={i}
                  className={css.clay}
                  data-kind={part.kind}
                  style={{ width: (100 * part.minutes) / row.step + '%' }}
                />
              ))}
            </div>
          </div>
        ))}
      </div>
      <div className={css.legend}>
        {categories.map((kind) => {
          const mins = day.parts.reduce((sum, p) => sum + (p.kind === kind ? p.end - p.start : 0), 0);
          return (
            mins > 0 && (
              <span key={kind}>
                <Pebble kind={kind} />
                {partName(kind, ar)} · {duration(mins, ar)}
              </span>
            )
          );
        })}
      </div>
    </div>
  );
}

type PickerProps = Pick<ViewProps, 'data' | 'ar' | 'spec'> & {
  index: number;
  choose: (i: number) => void;
};

function DayPicker({ data, ar, spec, index, choose }: PickerProps) {
  const weekly = spec.kind === 'week';
  const deadlines = spec.kind === 'deadlines';
  const { max, ticks } = weekScale(data.days);
  const unit = ticks.some((tick) => tick % 60) ? 1 : 60;
  return (
    <div className={css.plot} data-metric={spec.metric}>
      {weekly && (
        <div className={css.scale} aria-hidden="true">
          {ticks.map((tick) => (
            <span key={tick}>
              {localNumber(tick / unit, ar)}
              {tick > 0 && (unit === 1 ? (ar ? ' د' : 'm') : ar ? ' س' : ' h')}
            </span>
          ))}
        </div>
      )}
      <div
        className={css.days}
        role="group"
        aria-label={ar ? 'اختر يومًا' : 'Choose a day'}
        onKeyDown={(event) => moveBetweenDays(event, ar)}
      >
        {data.days.map((d, i) => {
          const due = deadlines && data.tasks.filter((t) => t.due?.day === i).length;
          const label = [
            dayLabel(d.date, ar),
            ...(deadlines
              ? [(ar ? 'مواعيد التسليم ' : 'Deadlines ') + localNumber(Number(due), ar)]
              : metrics.map((kind) => duration(d[kind], ar) + ' ' + partName(kind, ar))),
          ].join(ar ? '، ' : ', ');
          return (
            <button
              key={d.date}
              type="button"
              aria-label={label}
              aria-pressed={i === index}
              title={label}
              onClick={() => choose(i)}
            >
              {weekly && (
                <span className={css.column} aria-hidden="true">
                  {metrics.map(
                    (kind) =>
                      d[kind] > 0 && (
                        <span
                          className={css.clay}
                          key={kind}
                          data-kind={kind}
                          style={{ height: (100 * d[kind]) / max + '%' }}
                        />
                      ),
                  )}
                </span>
              )}
              <span className={css.day} data-has-due={!!due}>
                <span>{dayName(i, ar)}</span>
                {!weekly && <strong>{localNumber(calendarDay(d.date), ar)}</strong>}
                {deadlines && <span className={css.count}>{due ? localNumber(due, ar) : ''}</span>}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function DayDetail({ data, spec, ar, expanded, day }: ViewProps & { day: InsightDay }) {
  const weekly = spec.kind === 'week';
  const open = longestOpening(day);
  const breakdown = <Breakdown day={day} data={data} ar={ar} />;
  return (
    <div className={css.detail}>
      <div className={css.dayInfo} aria-live="polite" aria-atomic="true">
        <div className={css.detailTitle}>
          <b>{dayLabel(day.date, ar)}</b>
          <span>{localized(formatDay(day.date, ar), ar)}</span>
        </div>
        {weekly && (
          <div className={css.legend}>
            {metrics.map((kind) => (
              <span key={kind}>
                <Pebble kind={kind} />
                {duration(day[kind], ar)} {partName(kind, ar)}
              </span>
            ))}
          </div>
        )}
      </div>
      {!day.parts.length ? (
        <p className={css.note}>
          {ar ? 'انتهت ساعات الدراسة لهذا اليوم.' : 'Study hours have ended for this day.'}
        </p>
      ) : (
        <>
          {weekly && <Ribbon day={day} ar={ar} />}
          {expanded && open && (
            <p className={css.narrative}>
              {ar ? 'أطول فترة متاحة لديك هي ' : 'Your longest free stretch is '}
              <bdi>{period(open.start, open.end, ar)}</bdi>.
            </p>
          )}
          {weekly && !expanded ? (
            <details className={css.times}>
              <summary>
                {ar ? 'تفاصيل الفترات' : 'See exact times'}
                <ChevronDown size={15} aria-hidden />
              </summary>
              {breakdown}
            </details>
          ) : (
            breakdown
          )}
        </>
      )}
    </div>
  );
}

function Rhythm(props: InteractiveProps) {
  const { data, ar, spec, change } = props;
  const weekly = spec.kind === 'week';
  const scope = insightDay(spec);
  const peak = Math.max(...data.days.map((day) => day[spec.metric]));
  const index = scope < 0 ? data.days.findIndex((day) => day[spec.metric] === peak) : scope;
  const day = data.days[index];
  const label =
    spec.metric === 'free'
      ? ar
        ? 'متاحة ضمن ساعات الدراسة'
        : 'open during study hours'
      : ar
        ? 'للدراسة'
        : 'of planned study';
  const all = { ...spec, day: -1, kind: 'week' } as const;
  return (
    <div className={css.layout}>
      <div className={css.main}>
        <div className={css.totals}>
          <div aria-live="polite" aria-atomic="true">
            <strong>{duration(insightValue(data, spec), ar)}</strong>
            <span>
              {label}{' '}
              {scope < 0
                ? ar
                  ? 'هذا الأسبوع'
                  : 'this week'
                : (ar ? 'يوم ' : 'on ') + dayLabel(day.date, ar)}
            </span>
          </div>
          <div className={css.key} role="group" aria-label={ar ? 'اختر المجموع' : 'Show total for'}>
            {metrics.map((kind) => (
              <button
                type="button"
                key={kind}
                aria-pressed={kind === spec.metric}
                onClick={() => change({ ...spec, metric: kind })}
              >
                <Pebble kind={kind} />
                {partName(kind, ar)}
              </button>
            ))}
          </div>
        </div>
        <DayPicker data={data} spec={spec} ar={ar} index={index} choose={(day) => change({ ...spec, day })} />
        {!weekly && <Timeline day={day} ar={ar} />}
        <div className={css.actions}>
          <button
            type="button"
            onClick={() => change(weekly ? { ...spec, kind: 'timeline', day: index } : all)}
          >
            {weekly
              ? ar
                ? 'اعرض فترات يوم ' + dayLabel(day.date, ar)
                : 'See ' + dayLabel(day.date, ar) + '’s timeline'
              : ar
                ? 'قارن أيام الأسبوع'
                : 'Compare the week'}
          </button>
          {weekly && scope >= 0 && (
            <button type="button" onClick={() => change(all)}>
              {ar ? 'الأسبوع' : 'Whole week'} · {duration(insightValue(data, all), ar)}
            </button>
          )}
        </div>
      </div>
      <DayDetail {...props} spec={spec} day={day} />
    </div>
  );
}

function TaskDetail({ data, task, ar, spec }: ViewProps & { task: InsightTask }) {
  const due = task.due;
  const day = spec.kind === 'deadlines' ? -1 : spec.day;
  const sessions = data.days.flatMap((d, i) =>
    day < 0 || day === i
      ? d.parts.flatMap((p) =>
          p.kind === 'study' && data.tasks[p.task] === task
            ? [{ date: d.date, start: p.start, end: p.end }]
            : [],
        )
      : [],
  );
  return (
    <div className={css.detail}>
      <div className={css.detailTitle} aria-live="polite">
        <bdi>{taskName(task, ar)}</bdi>
      </div>
      {due && (
        <p className={css.note} data-overdue={due.overdue}>
          {due.overdue ? (ar ? 'فات موعد التسليم' : 'Overdue') : ar ? 'موعد التسليم' : 'Due'}{' '}
          {dayLabel(dates[due.day], ar)} · <bdi>{atTime(due.by, ar)}</bdi>
        </p>
      )}
      {sessions.length > 0 ? (
        <>
          <p className={css.narrative}>
            {duration(minutesFor(task, day), ar)} {ar ? 'مجدولة' : 'scheduled'}
          </p>
          <ol className={css.parts} aria-label={ar ? 'فترات الدراسة' : 'Scheduled study'}>
            {sessions.map(({ date, start, end }) => (
              <li key={date + '-' + start}>
                <Pebble kind="study" />
                <span>
                  {dayLabel(date, ar)}
                  <bdi className={css.range}>{period(start, end, ar)}</bdi>
                </span>
                <span>{duration(end - start, ar)}</span>
              </li>
            ))}
          </ol>
        </>
      ) : (
        <p className={css.note}>{ar ? 'لا توجد فترات مجدولة.' : 'No sessions scheduled.'}</p>
      )}
      {task.missing > 0 && (
        <p className={css.note} data-overdue>
          {duration(task.missing, ar)} {ar ? 'لم تُجدول بعد.' : 'still unscheduled.'}
        </p>
      )}
    </div>
  );
}

function Tasks(props: InteractiveProps) {
  const { data, ar, spec, change } = props;
  const [chosen, setChosen] = useState<InsightTask>();
  const due = spec.kind === 'deadlines';
  const tasks = taskRows(data, spec);
  const selected = chosen && tasks.includes(chosen) ? chosen : tasks[0];
  const total = insightValue(data, spec);
  const scope = spec.day < 0 ? (ar ? 'هذا الأسبوع' : 'this week') : dayLabel(dates[spec.day], ar);
  return (
    <div className={css.layout}>
      <div className={css.main}>
        <div className={css.totals}>
          <div aria-live="polite" aria-atomic="true">
            <strong>{due ? localNumber(total, ar) : duration(total, ar)}</strong>
            <span>
              {due ? (ar ? 'للتسليم' : 'due') : ar ? 'للدراسة' : 'scheduled'} {scope}
            </span>
          </div>
          {spec.day >= 0 && (
            <button type="button" className={css.reset} onClick={() => change({ ...spec, day: -1 })}>
              {ar ? 'الأسبوع كاملًا' : 'Whole week'}
            </button>
          )}
        </div>
        {due && (
          <DayPicker
            data={data}
            spec={spec}
            ar={ar}
            index={spec.day}
            choose={(day) => change({ ...spec, day })}
          />
        )}
        <div className={css.tasks} role="group" aria-label={ar ? 'اختر مهمة' : 'Choose a task'}>
          {tasks.map((task) => {
            const date = due && task.due;
            const minutes = minutesFor(task, spec.day);
            return (
              <button
                key={data.tasks.indexOf(task)}
                type="button"
                aria-pressed={task === selected}
                onClick={() => setChosen(task)}
              >
                {date && (
                  <span className={css.date} data-overdue={date.overdue}>
                    {dayName(date.day, ar)}
                    <strong>{localNumber(calendarDay(dates[date.day]), ar)}</strong>
                  </span>
                )}
                <bdi>{taskName(task, ar)}</bdi>
                <span className={css.amount}>
                  {duration(date ? task.remaining : minutes, ar)}
                  {date && <span>{ar ? 'متبقية' : 'left'}</span>}
                </span>
                {date ? (
                  <span className={css.due} data-overdue={date.overdue}>
                    {date.overdue ? (ar ? 'فات الموعد' : 'Overdue') : dayLabel(dates[date.day], ar)}
                    {' · '}
                    <bdi>{atTime(date.by, ar)}</bdi>
                  </span>
                ) : (
                  <span className={css.track} aria-hidden="true">
                    <span className={css.clay} style={{ width: (100 * minutes) / total + '%' }} />
                  </span>
                )}
              </button>
            );
          })}
        </div>
        {!tasks.length && (
          <p className={css.note}>
            {due
              ? ar
                ? 'لا توجد مواعيد تسليم في هذه الفترة.'
                : 'No deadlines in this period.'
              : ar
                ? 'لا توجد فترات دراسة في هذه الفترة.'
                : 'No study scheduled in this period.'}
          </p>
        )}
        <div className={css.actions}>
          <button type="button" onClick={() => change({ kind: 'week', day: -1, metric: 'study' })}>
            {ar ? 'قارن أيام الأسبوع' : 'Compare the week'}
          </button>
        </div>
      </div>
      {selected ? (
        <TaskDetail {...props} task={selected} />
      ) : (
        props.expanded && (
          <DayDetail {...props} spec={{ ...spec, kind: 'week' }} day={data.days[Math.max(0, spec.day)]} />
        )
      )}
    </div>
  );
}

function InsightView({
  saved,
  proposed,
  spec,
  ar,
  expanded = false,
  preview: initial,
  onExpand,
}: ReturnType<typeof insightViews> & Omit<InsightProps, 'week' | 'offer'>) {
  const [preview, setPreview] = useState(() => initial ?? previewFirst(saved, proposed, spec));
  const [current, change] = useState(spec);
  const data = preview && proposed ? proposed : saved;
  const title = {
    week: ar ? 'ساعات الدراسة هذا الأسبوع' : 'This week’s study hours',
    timeline: ar ? 'ساعات الدراسة' : 'Study hours',
    workload: ar ? 'وقت الدراسة لكل مهمة' : 'Study time by task',
    deadlines: ar ? 'مواعيد التسليم' : 'Deadlines',
  }[current.kind];
  const savedLabel = ar ? 'الخطة الحالية' : 'Saved';
  const draftLabel = ar ? 'بعد الموافقة' : 'If approved';
  const expandLabel = ar ? 'تكبير الرسم البياني' : 'Expand chart';
  const View = current.kind === 'week' || current.kind === 'timeline' ? Rhythm : Tasks;
  return (
    <figure
      className={'clay-insight ' + css.chart}
      data-kind={current.kind}
      data-expanded={expanded}
      dir={ar ? 'rtl' : 'ltr'}
      lang={ar ? 'ar' : 'en'}
    >
      <figcaption>
        <span className={css.title}>
          <ClayIcon name={icon[current.kind]} size={expanded ? 41 : 32} />
          <span>{title}</span>
        </span>
        {proposed ? (
          <span className={css.source} role="group" aria-label={ar ? 'الخطة المعروضة' : 'Plan shown'}>
            <button type="button" aria-pressed={!preview} onClick={() => setPreview(false)}>
              {savedLabel}
            </button>
            <button type="button" aria-pressed={preview} onClick={() => setPreview(true)}>
              {draftLabel}
            </button>
          </span>
        ) : (
          <span className={css.saved}>{savedLabel}</span>
        )}
        {!expanded && onExpand && (
          <ClayIconButton
            compact
            title={expandLabel}
            aria-label={expandLabel}
            onClick={() => onExpand({ ...current }, preview)}
            icon={<Maximize2 size={18} />}
          />
        )}
      </figcaption>
      {View === Rhythm && (spec.kind === 'workload' || spec.kind === 'deadlines') && (
        <button type="button" className={css.reset} onClick={() => change(spec)}>
          {spec.kind === 'deadlines'
            ? ar
              ? 'العودة إلى مواعيد التسليم'
              : 'Back to deadlines'
            : ar
              ? 'العودة إلى المهام'
              : 'Back to tasks'}
        </button>
      )}
      <View data={data} spec={current} ar={ar} expanded={expanded} change={change} />
    </figure>
  );
}

// Standalone public views use the same frame and interaction state without
// requiring the caller to supply a week or expose a proposal.
export function StudyRhythm({ data, spec, ar, expanded }: ViewProps) {
  return (
    <InsightView
      key={[spec.kind, spec.metric, spec.day].join('/')}
      saved={data}
      proposed={undefined}
      spec={spec}
      ar={ar}
      expanded={expanded}
    />
  );
}
export function StudyTasks(props: ViewProps) {
  return <StudyRhythm {...props} />;
}

export function Insight({ week, spec, ar, offer, expanded, onExpand, preview }: InsightProps) {
  const views = useMemo(() => insightViews(week, offer), [week, offer]);
  const valid = parseInsight(spec);
  if (!valid) return null;
  return (
    <InsightView
      key={[week.revision, valid.kind, valid.metric, valid.day, !!views.proposed].join('/')}
      {...views}
      spec={valid}
      ar={ar}
      expanded={expanded}
      preview={preview}
      onExpand={onExpand}
    />
  );
}
