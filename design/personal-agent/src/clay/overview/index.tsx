import { useMemo, useState, type KeyboardEvent, type CSSProperties } from 'react';
import { dayLabel, type Week } from '@/components/judges/week';
import { accept, formatDay, type Offer } from '../../plan';
import type { Locale } from '../places';
import type { Chart } from '../ConversationModel';
import { Insight, type InsightSpec } from '../insights';
import { duration, localNumber } from '../insights/data';
import { ClayIcon, type ClayIconName } from '../icons';
import { ArrowUpRight, ChevronRight, MessageCircle, FileText, Maximize2 } from '../glyphs';
import { ClayButton } from '../controls';
import { calendarMinutes, kinds, type Kind } from './minutes';
import './overview.css';

type Props = Locale & {
  week: Week;
  offer?: Offer;
  chart?: Chart;
  openDay: (day: string) => void;
  review: () => void;
  ask: () => void;
  onLatest?: () => void;
};
type Section = 'overview' | 'week' | 'workload' | 'deadlines';
const labels: Record<Kind, [string, string, ClayIconName]> = {
  routine: ['Daily routine', 'الروتين اليومي', 'routine'],
  travel: ['Travel', 'التنقّل', 'travel'],
  classes: ['Classes', 'الحصص', 'school'],
  focus: ['Study sessions', 'جلسات الدراسة', 'study'],
  other: ['Other plans', 'مواعيد أخرى', 'calendar'],
};
const text = (kind: Kind, ar: boolean) => labels[kind][ar ? 1 : 0];
const quick = (d: string, ar: boolean) => (ar ? dayLabel(d, true).slice(2) : dayLabel(d, false).slice(0, 3));
type Totals = ReturnType<typeof calendarMinutes>;
type GraphProps = Locale & { data: Totals; day: number; pick: (day: number) => void; highlight?: Kind };
function Bars({ data, day, pick, highlight, ar, l }: GraphProps) {
  function move(e: KeyboardEvent<HTMLButtonElement>, index: number) {
    const delta = ar ? -1 : 1;
    const next =
      e.key === 'Home'
        ? 0
        : e.key === 'End'
          ? 6
          : e.key === 'ArrowLeft'
            ? index - delta
            : e.key === 'ArrowRight'
              ? index + delta
              : undefined;
    if (next === undefined) return;
    e.preventDefault();
    const valid = Math.max(0, Math.min(6, next));
    pick(valid);
    e.currentTarget.parentElement?.querySelectorAll('button')[valid]?.focus();
  }
  return (
    <div
      className="kiln-graph"
      role="group"
      aria-label={l('Calendar time per day', 'الوقت المجدول في كل يوم')}
    >
      <div className="kiln-sheets" aria-hidden="true">
        {data.ticks.map((value) => (
          <div key={value} style={{ bottom: (value / data.max) * 100 + '%' }}>
            <span>{value === 0 ? localNumber(0, ar) : duration(value, ar)}</span>
          </div>
        ))}
      </div>
      <div className="kiln-columns">
        {data.days.map((entry, i) => {
          const totals = kinds
            .filter((k) => entry.minutes[k] > 0)
            .map((k) => text(k, ar) + ' ' + duration(entry.minutes[k], ar))
            .join(ar ? '، ' : ', ');
          const spoken = dayLabel(entry.date, ar) + ' · ' + duration(entry.total, ar) + ' · ' + totals;
          return (
            <button
              type="button"
              key={entry.date}
              className="kiln-day"
              aria-pressed={i === day}
              aria-label={spoken}
              onKeyDown={(e) => move(e, i)}
              onClick={() => pick(i)}
              style={{ '--lag': i * 38 + 'ms' } as CSSProperties}
            >
              <span className="kiln-column" aria-hidden>
                {kinds.map(
                  (kind) =>
                    entry.minutes[kind] > 0 && (
                      <span
                        key={kind}
                        data-pigment={kind}
                        data-muted={!!highlight && highlight !== kind}
                        className="kiln-piece"
                        style={{ height: (100 * entry.minutes[kind]) / data.max + '%' }}
                      >
                        <i />
                      </span>
                    ),
                )}
                <span className="kiln-point">{duration(entry.total, ar)}</span>
              </span>
              <span className="kiln-day-name">{quick(entry.date, ar)}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function Overview({
  week,
  offer,
  ar,
  l,
  openDay,
  embedded,
  previewing,
  initial = 0,
  showAll,
}: Omit<Props, 'chart' | 'review' | 'ask'> & {
  initial?: number;
  previewing?: boolean;
  embedded?: boolean;
  showAll?: (selected: number, preview: boolean) => void;
}) {
  const saved = useMemo(() => calendarMinutes(week), [week]);
  const changed = useMemo(() => {
    const next = offer ? accept(week, offer) : week;
    return next === week ? undefined : calendarMinutes(next);
  }, [week, offer]);
  const [preview, show] = useState(previewing ?? !!changed);
  const data = preview && changed ? changed : saved;
  const [day, pick] = useState(initial < 0 ? 0 : initial);
  const [highlight, focus] = useState<Kind>();
  const selected = data.days[day];
  const delta = changed ? changed.total - saved.total : 0;
  const choices = kinds.filter((k) => data.totals[k] || saved.totals[k]);
  const name = dayLabel(selected.date, ar);
  return (
    <article className="kiln" data-small={!!embedded}>
      <div className="kiln-heading">
        <div>
          {embedded ? (
            <h2>{l('Your week', 'أسبوعك')}</h2>
          ) : (
            <h1>{l('Where your time goes', 'كيف يتوزّع وقتك؟')}</h1>
          )}
          <p aria-live="polite">
            <strong>{duration(data.total, ar)}</strong>{' '}
            {l('on your calendar this week', 'في تقويمك هذا الأسبوع')}
            {preview && changed && !!delta && (
              <span className="kiln-difference">
                {l(' · ', ' · ')}
                {duration(Math.abs(delta), ar)}{' '}
                {delta > 0
                  ? l('more if approved', 'إضافية عند الموافقة')
                  : l('less if approved', 'أقل عند الموافقة')}
              </span>
            )}
          </p>
        </div>
        <div className="kiln-controls">
          {changed && (
            <div className="plan-switch" role="group" aria-label={l('Plan shown', 'الخطة المعروضة')}>
              <button type="button" aria-pressed={!preview} onClick={() => show(false)}>
                {l('Saved', 'الحالية')}
              </button>
              <button type="button" aria-pressed={preview} onClick={() => show(true)}>
                {l('If approved', 'بعد الموافقة')}
              </button>
            </div>
          )}
          {showAll && (
            <button
              aria-label={l('Expand chart', 'تكبير الرسم')}
              title={l('Expand chart', 'تكبير الرسم')}
              className="kiln-grow"
              onClick={() => showAll(day, preview)}
            >
              <Maximize2 size={18} />
            </button>
          )}
        </div>
      </div>
      <div className="kiln-figure">
        <div className="kiln-left">
          <div className="kiln-key" role="group" aria-label={l('Highlight a category', 'حدّد فئة')}>
            {choices.map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => focus(highlight === k ? undefined : k)}
                aria-pressed={highlight === k}
              >
                <i data-pigment={k} />
                {text(k, ar)}
              </button>
            ))}
          </div>
          <Bars data={data} day={day} pick={pick} highlight={highlight} ar={ar} l={l} />
          <p className="kiln-note">
            {highlight ? (
              <>
                <b>{text(highlight, ar)}</b>
                {' · '}
                {duration(data.totals[highlight], ar)} {l('this week', 'هذا الأسبوع')}
              </>
            ) : (
              l(
                'Includes breaks between study sessions. Overlapping plans count once.',
                'يشمل فترات الراحة بين الجلسات. لا تُحتسب المواعيد المتداخلة مرتين.',
              )
            )}
          </p>
        </div>
        {embedded ? (
          <div className="kiln-brief" aria-live="polite">
            <strong>
              {name} · {duration(selected.total, ar)}
            </strong>
            <div>
              {choices
                .filter((k) => selected.minutes[k])
                .map((k) => (
                  <span key={k}>
                    <i data-pigment={k} />
                    {text(k, ar)} {duration(selected.minutes[k], ar)}
                  </span>
                ))}
            </div>
          </div>
        ) : (
          <aside className="kiln-detail" aria-live="polite" key={day}>
            <div className="kiln-date">
              <h2>{name}</h2>
              <span>{formatDay(selected.date, ar)}</span>
            </div>
            <p className="kiln-hours">{duration(selected.total, ar)}</p>
            <div className="kiln-rows">
              {choices.map((kind) => (
                <div key={kind} className="kiln-entry" data-active={highlight === kind}>
                  <ClayIcon name={labels[kind][2]} size={30} />
                  <span>{text(kind, ar)}</span>
                  <strong>{duration(selected.minutes[kind], ar)}</strong>
                </div>
              ))}
            </div>
            <button className="kiln-open" onClick={() => openDay(selected.date)}>
              {l('See ' + name + '’s schedule', 'جدول ' + name)}
              <ChevronRight className="next" size={17} />
            </button>
          </aside>
        )}
      </div>
    </article>
  );
}

export function CalendarReply({
  chart,
  ar,
  l,
  expand,
}: Locale & { chart: Chart; expand: (chart: Chart) => void }) {
  return (
    <div className="analysis calendar-visual">
      <Overview
        embedded
        initial={chart.spec.day}
        ar={ar}
        l={l}
        week={chart.week}
        offer={chart.offer}
        previewing={chart.preview ?? false}
        openDay={() => expand(chart)}
        showAll={(day, preview) => expand({ ...chart, spec: { ...chart.spec, day }, preview })}
      />
    </div>
  );
}

export function Analysis({ week, offer, chart, ar, l, review, ask, openDay, onLatest }: Props) {
  const [tab, set] = useState<Section>(
    chart?.calendar
      ? 'overview'
      : chart?.spec.kind === 'timeline'
        ? 'week'
        : (chart?.spec.kind ?? 'overview'),
  );
  const [current, latest] = useState(false);
  const snapshot = current ? undefined : chart;
  const older = snapshot && snapshot.week !== week;
  const names: [Section, string][] = [
    ['overview', l('Overview', 'نظرة عامة')],
    ['week', l('Study hours', 'ساعات الدراسة')],
    ['workload', l('By task', 'المهام')],
    ['deadlines', l('Deadlines', 'التسليم')],
  ];
  const visibleWeek = snapshot?.week ?? week,
    draft = snapshot ? snapshot.offer : offer;
  const same =
    !snapshot?.calendar &&
    (tab === snapshot?.spec.kind || (tab === 'week' && snapshot?.spec.kind === 'timeline'));
  const spec: InsightSpec =
    same && snapshot
      ? snapshot.spec
      : { kind: tab === 'overview' ? 'week' : tab, metric: tab === 'week' ? 'free' : 'study', day: -1 };
  return (
    <div className="analysis">
      <header className="analysis-nav">
        <div role="group" aria-label={l('Choose an analysis', 'اختر التحليل')}>
          {names.map(([k, title]) => (
            <button key={k} aria-pressed={k === tab} onClick={() => set(k)}>
              {title}
            </button>
          ))}
        </div>
        <span>{l('28 Dec – 3 Jan', '28 ديسمبر – 3 يناير')}</span>
      </header>
      {older && (
        <div className="snapshot-note">
          {l('This answer shows your earlier calendar.', 'هذه الإجابة مبنية على تقويمك السابق.')}
          <ClayButton
            tone="secondary"
            compact
            onClick={() => {
              latest(true);
              onLatest?.();
            }}
            icon={<ArrowUpRight size={15} />}
          >
            {l('Use latest week', 'اعرض آخر تحديث')}
          </ClayButton>
        </div>
      )}
      {tab === 'overview' ? (
        <Overview
          initial={snapshot?.calendar ? snapshot.spec.day : 0}
          previewing={snapshot?.calendar ? (snapshot.preview ?? false) : undefined}
          ar={ar}
          l={l}
          week={visibleWeek}
          offer={draft}
          openDay={openDay}
          key={visibleWeek.revision}
        />
      ) : (
        <Insight
          ar={ar}
          spec={spec}
          preview={same ? snapshot?.preview : undefined}
          week={visibleWeek}
          offer={draft}
          expanded
          key={JSON.stringify(spec) + visibleWeek.revision}
        />
      )}
      <footer className="visual-actions">
        <ClayButton compact tone="secondary" onClick={ask} icon={<MessageCircle size={17} />}>
          {l('Ask Murshid', 'اسأل مرشد')}
        </ClayButton>
        {offer && !older && (
          <ClayButton tone="quiet" onClick={review} compact icon={<FileText size={17} />}>
            {l('Review suggestion', 'راجع الخطة')}
          </ClayButton>
        )}
      </footer>
    </div>
  );
}
