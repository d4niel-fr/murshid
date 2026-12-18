'use client';

import { Clay, openAssistant } from '@murshid/design/learning';
import { CalendarDays, ArrowUpRight, Check, Sun } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useApp } from '@/components/providers/app-provider';
import { addDays, dubaiHour, formatDate } from '@/lib/dates';
import { clock, CLOSE, dayPlan, OPEN } from '@/lib/free-time';
import type { Dashboard } from '@/lib/types';

const pct = (m: number) => Math.min(100, Math.max(0, (100 * (m - OPEN)) / (CLOSE - OPEN)));

export function DayBrief({ data, hello, ready }: { data: Dashboard; hello: string; ready: boolean }) {
  const { world, locale, tx, user, update, hydrated, apiStatus } = useApp();
  const [duration, setDuration] = useState(45);
  const [now, setNow] = useState<number>();
  const [day, setDay] = useState<0 | 1>();
  useEffect(() => {
    function tick() {
      const time = new Date();
      setNow(dubaiHour(time) * 60 + time.getUTCMinutes());
    }
    tick();
    const timer = setInterval(tick, 15000);
    return () => clearInterval(timer);
  }, []);
  const offset = day ?? (now !== undefined && now > CLOSE - 30 && data.tomorrow ? 1 : 0);
  const date = addDays(world.today, offset);
  const tasks = offset ? (data.tomorrow ?? []) : data.today;
  const calendar = data.upcoming.filter((item) => item.date === date);
  const plan = dayPlan(
    tasks,
    { ...user, planner: user.planner.filter((b) => !b.owner || b.owner === data.student.id) },
    date,
    offset ? 0 : (now ?? 0),
    duration,
  );
  const { saved, slot, end, conflict } = plan;
  const available = hydrated && ready && now !== undefined;
  const tomorrow = tx('Tomorrow', 'غدًا');
  const today = tx('Today', 'اليوم');
  const label = offset ? tomorrow : today;
  const next = plan.work[0] ?? calendar[0];
  const reminder = data.upcoming
    .filter((item) => item.date > date)
    .sort((a, b) => a.date.localeCompare(b.date))[0];
  const save = () => {
    if (!available || slot === null || saved) return;
    const id = 'rest-' + crypto.randomUUID();
    update((u) => ({
      ...u,
      planner: [
        ...u.planner,
        {
          id,
          owner: data.student.id,
          date,
          start: clock(slot),
          minutes: duration,
          title: tx('Free time', 'وقت فراغ'),
          area: 'wellbeing',
        },
      ],
    }));
  };
  const undo = () => {
    if (saved) update((u) => ({ ...u, planner: u.planner.filter((b) => b.id !== saved.id) }));
  };
  return (
    <section className="day-brief">
      <div className="day-main">
        <div className="day-intro" data-guide="day">
          <div className="day-kicker">
            <span>{formatDate(world.today, locale, { weekday: 'long', day: 'numeric', month: 'long' })}</span>
            <Link data-guide="planner" href="/app/planner">
              <CalendarDays size={16} />
              {tx('Planner', 'المخطط')}
            </Link>
          </div>
          <h1>{hello}</h1>
          <div className="day-switch">
            {[today, tomorrow].map((name, i) => (
              <button
                type="button"
                key={i}
                aria-pressed={offset === i}
                disabled={i === 1 && !data.tomorrow}
                onClick={() => setDay(i === 0 ? 0 : 1)}
              >
                {name}
              </button>
            ))}
          </div>
          <div className="day-info" key={label} aria-live="polite">
            {available && (
              <>
                <p>
                  {plan.minutes > 0
                    ? tx(
                        `About ${plan.minutes} min of tasks and activities`,
                        `حوالي ${plan.minutes} دقيقة للمهام والأنشطة`,
                      )
                    : plan.work.length
                      ? tx('Some tasks need a time estimate', 'بعض المهام تحتاج إلى تقدير الوقت')
                      : tx('No more timed tasks', 'لا توجد مهام محددة الوقت')}
                </p>
                {next && (
                  <span>
                    {tx('Up next', 'التالي')} · {next.title}
                  </span>
                )}
              </>
            )}
          </div>
          <button type="button" onClick={openAssistant} className="day-ask">
            <Clay size={52} />
            {tx('Ask Murshid', 'اسأل مرشد')}
            <ArrowUpRight size={17} />
          </button>
          <Clay name="study" size={190} />
        </div>
        <div className="day-rest" data-guide="break">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="inline-flex items-center gap-2 text-base font-medium">
              <Sun className="size-5" />
              {tx('Time for you', 'وقت لك')}
            </h2>
            {!saved && (
              <div className="flex gap-1">
                {[30, 45, 60].map((n) => (
                  <button
                    key={n}
                    type="button"
                    aria-pressed={n === duration}
                    onClick={() => setDuration(n)}
                    className="rounded-xl border border-black/15 px-2.5 py-2 text-xs font-medium aria-pressed:bg-[#253451] aria-pressed:text-white"
                  >
                    {n} {tx('min', 'د')}
                  </button>
                ))}
              </div>
            )}
          </div>
          {!available ? (
            <p role="status" className="my-6">
              {apiStatus === 'down'
                ? tx('Reconnect to check your tasks.', 'أعد الاتصال للتحقق من مهامك.')
                : tx('Checking your day…', 'نتحقق من يومك…')}
            </p>
          ) : (
            <>
              <div aria-live="polite" className="mt-4">
                <p className="text-sm">
                  {label} ·{' '}
                  {saved
                    ? tx('Saved in your planner', 'محفوظ في مخططك')
                    : tx('Free in your planner', 'فترة متاحة في جدولك')}
                </p>
                {slot !== null && end !== null ? (
                  <p
                    dir="ltr"
                    className="mt-1 text-[clamp(1.75rem,3vw,2.65rem)] font-medium leading-tight tracking-tight tabular-nums rtl:text-right"
                  >
                    {clock(slot)} – {clock(end)}
                  </p>
                ) : (
                  <p className="mt-1 text-xl">
                    {tx('No gap this long before 21:00.', 'لا توجد فترة بهذه المدة قبل الساعة 21:00.')}
                  </p>
                )}
              </div>
              <div dir="ltr" aria-hidden className="mt-5">
                <div className="relative h-3 overflow-hidden rounded-md bg-black/10">
                  {plan.occupied.map((block, i) => (
                    <span
                      key={i}
                      className="absolute inset-y-0 bg-[#5685cf]"
                      style={{ left: pct(block.start) + '%', width: pct(block.end) - pct(block.start) + '%' }}
                    />
                  ))}
                  {slot !== null && end !== null && (
                    <span
                      className="absolute inset-y-0 rounded-sm border border-black/30 bg-[#ffac6f] motion-safe:transition-all"
                      style={{ left: pct(slot) + '%', width: pct(end) - pct(slot) + '%' }}
                    />
                  )}
                </div>
                <div className="mt-1.5 flex justify-between text-xs tabular-nums opacity-70">
                  <span>15:00</span>
                  <span>18:00</span>
                  <span>21:00</span>
                </div>
              </div>
              <p className="my-3 text-xs leading-relaxed">
                {conflict
                  ? tx(
                      'A new commitment overlaps your break. Remove it to find another gap.',
                      'هناك تعارض مع وقت راحتك. احذفه لاختيار وقت آخر.',
                    )
                  : tx(
                      'Based on timed tasks and planner blocks in Dubai time.',
                      'حسب المهام المحددة والمخطط بتوقيت دبي.',
                    )}{' '}
                {plan.unknown > 0 && tx('Missing lengths use 30 min.', 'نقدّر المدة المجهولة بـ30 دقيقة.')}{' '}
                {(plan.untimed > 0 || calendar.length > 0) &&
                  tx('Check items without times, too.', 'راجع أيضًا المواعيد دون وقت محدد.')}
              </p>
              {saved ? (
                <div className="flex flex-wrap items-center gap-3">
                  <Link href="/app/planner" className="inline-flex items-center gap-1 text-sm font-medium">
                    <Check className="size-4" />
                    {tx('Open planner', 'افتح المخطط')}
                  </Link>
                  <button className="text-sm underline underline-offset-4" type="button" onClick={undo}>
                    {tx('Remove break', 'حذف الاستراحة')}
                  </button>
                </div>
              ) : slot !== null ? (
                <button
                  type="button"
                  onClick={save}
                  className="rounded-xl bg-[#253451] px-5 py-3 text-sm font-medium text-white hover:bg-[#355892]"
                >
                  {tx('Keep this time free', 'احجز هذا الوقت لي')}
                </button>
              ) : (
                <Link href="/app/planner" className="text-sm underline">
                  {tx('Review my planner', 'راجع مخططي')}
                </Link>
              )}
            </>
          )}
        </div>
      </div>
      <div className="day-links">
        <Link href="/app/school" data-guide="work">
          <Clay name="dates" size={50} />
          {tx('Homework & feedback', 'الواجبات والملاحظات')} <ArrowUpRight size={18} />
        </Link>
        <Link href="/app/timetable">
          <Clay name="balance" size={54} />
          {tx('Class timetable', 'جدول الحصص')} <ArrowUpRight size={18} />
        </Link>
        <Link href="/app/planner">
          <Clay name="run" size={45} />
          <span>
            {reminder && available ? (
              <>
                {formatDate(reminder.date, locale, { day: 'numeric', month: 'short' })} · {reminder.title}
              </>
            ) : (
              tx('See the week', 'شاهد الأسبوع')
            )}
          </span>
          <ArrowUpRight size={18} />
        </Link>
      </div>
    </section>
  );
}
