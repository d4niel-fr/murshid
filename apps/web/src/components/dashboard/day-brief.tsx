'use client';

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
    <section className="on-deep mb-4 overflow-hidden rounded-[var(--radius-band)] p-5 sm:p-7 xl:p-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="eyebrow">
          {formatDate(world.today, locale, { weekday: 'long', day: 'numeric', month: 'long' })}
        </p>
        <div className="flex items-center gap-4 text-sm">
          <Link className="inline-flex items-center gap-2 hover:underline" href="/app/planner">
            <CalendarDays className="size-4" />
            {tx('Planner', 'المخطط')}
          </Link>
          <Link
            className="inline-flex items-center gap-1 rounded-full bg-white px-4 py-2 font-medium text-[#171613]"
            href="/app/chat"
          >
            {tx('Ask Murshid', 'اسأل مرشد')}
            <ArrowUpRight className="size-4 rtl:-scale-x-100" />
          </Link>
        </div>
      </div>
      <div className="mt-6 grid items-center gap-6 md:grid-cols-[1fr_1.06fr] xl:gap-10">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h1 className="display min-w-0 max-w-[14ch] text-[2.5rem] [overflow-wrap:anywhere] xl:text-[3.5rem] rtl:leading-tight">
              {hello}
            </h1>
            <img
              src="/classroom/bot.webp"
              alt=""
              width="90"
              height="90"
              className="w-16 -rotate-12 transition-transform duration-300 motion-safe:hover:rotate-6 lg:w-20"
            />
          </div>
          <div className="my-5 inline-flex rounded-full bg-white/10 p-1 text-sm">
            {[today, tomorrow].map((name, i) => (
              <button
                type="button"
                key={i}
                aria-pressed={offset === i}
                disabled={i === 1 && !data.tomorrow}
                className="rounded-full px-4 py-2 transition-colors aria-pressed:bg-white aria-pressed:text-black disabled:opacity-45"
                onClick={() => setDay(i === 0 ? 0 : 1)}
              >
                {name}
              </button>
            ))}
          </div>
          {available && (
            <div aria-live="polite">
              <p className="text-lg font-medium leading-tight tracking-tight sm:text-xl">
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
                <p className="mt-2 break-words text-sm text-white/75">
                  {tx('Up next', 'التالي')} · {next.title}
                </p>
              )}
              <Link
                className="mt-3 inline-flex items-center gap-1 text-sm text-[#e3ef55] hover:underline"
                href="/app/school"
              >
                {tx('Check homework and feedback', 'الواجبات وملاحظات المعلم')}
                <ArrowUpRight className="size-4 rtl:-scale-x-100" />
              </Link>
            </div>
          )}
        </div>
        <div className="min-w-0 rounded-[22px] bg-[#eff3dc] p-5 text-[#18241c] sm:p-6">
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
                    className="rounded-full border border-black/15 px-2.5 py-2 text-xs font-medium aria-pressed:bg-[#17231c] aria-pressed:text-white"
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
                    : tx('Gap in your schedule', 'فترة متاحة في جدولك')}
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
                      className="absolute inset-y-0 bg-[#526b59]"
                      style={{ left: pct(block.start) + '%', width: pct(block.end) - pct(block.start) + '%' }}
                    />
                  ))}
                  {slot !== null && end !== null && (
                    <span
                      className="absolute inset-y-0 rounded-sm border border-black/30 bg-[#d9ea3e] motion-safe:transition-all"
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
                  className="rounded-full bg-[#18241c] px-5 py-3 text-sm font-medium text-white hover:bg-[#334639]"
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
      {available && (
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-white/15 pt-4 text-sm">
          <p className="min-w-0 break-words text-white/75">
            {reminder ? (
              <>
                <span className="font-medium text-white">
                  {formatDate(reminder.date, locale, { weekday: 'short', day: 'numeric', month: 'short' })}
                </span>{' '}
                · {reminder.title}
              </>
            ) : (
              tx('No upcoming deadlines or events listed.', 'لا توجد مواعيد أو فعاليات قادمة.')
            )}
          </p>
          <Link className="inline-flex items-center gap-1 hover:underline" href="/app/timetable">
            {tx('Class timetable', 'جدول الحصص')}
            <ArrowUpRight className="size-4 rtl:-scale-x-100" />
          </Link>
        </div>
      )}
    </section>
  );
}
