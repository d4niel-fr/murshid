import { useRef, useState } from 'react';
import { openWeek, dayLabel, propose } from '@/components/judges/week';
import { Sheet, Details, Adjust } from '../../Sheets';
import { Invitation } from '../../Invitation';
import {
  reportOffer,
  accept,
  undo,
  dates,
  upcoming,
  range,
  titleFor,
  resolveReply,
  type Offer,
} from '../../plan';
import { ClayButton } from '../controls';
import { Analysis } from '../overview';
import { Composer } from '../composer';
import { visualRequest } from '../visual-request';
import type { Chart } from '../ConversationModel';
import type { Locale } from '../places';
import { ArrowUpRight, RotateCcw } from '../glyphs';

export type PlanChapter = 'Buttons' | 'Composer' | 'Charts';
type Panel = 'more' | 'adjust' | 'guide' | 'tools' | 'agenda';
type Props = Locale & { chapter: PlanChapter; set: (x: PlanChapter) => void };

export function PlanSample({ chapter, set, ar, l }: Props) {
  const [week, write] = useState(openWeek);
  const [offer, show] = useState<Offer>(() => reportOffer(week)!);
  const [minutes, estimate] = useState(90);
  const [saved, save] = useState(false);
  const [dialog, open] = useState<Panel>();
  const [day, select] = useState(dates[0]);
  const [text, edit] = useState('');
  const [reply, say] = useState('');
  const [chart, draw] = useState<Chart>();
  const input = useRef<HTMLTextAreaElement>(null);
  const locale = { ar, l };
  const guide = l(
    'This example runs the sample planner on your device. Try moving physics to tomorrow or asking about your free time.',
    'يعمل هذا المثال على جهازك. جرّب نقل الفيزياء إلى الغد أو اسأل عن وقت فراغك.',
  );
  const lesson = l('I have pottery until 7 tonight. Can we start after that?', 'انقل الفيزياء إلى الغد');
  const question = l('Show my free time this week.', 'اعرض وقت فراغي هذا الأسبوع.');
  const reset = () => {
    const clean = openWeek();
    write(clean);
    show(reportOffer(clean)!);
    save(false);
    open(undefined);
    edit('');
    estimate(90);
    say('');
    draw(undefined);
  };
  const change = (fresh: Offer, duration: number) => {
    estimate(duration);
    show(fresh);
    save(false);
    open(undefined);
    draw(undefined);
    say('');
  };
  const approve = () => {
    const next = accept(week, offer);
    if (next !== week) {
      write(next);
      save(true);
      open(undefined);
      draw(undefined);
    }
  };
  function send(q: string) {
    const draft = saved ? undefined : offer;
    const request = visualRequest(q);
    edit('');
    if (request) {
      draw({ calendar: request.calendar, spec: request.fallback, week, offer: draft, origin: 'local' });
      set('Charts');
      say('');
      return;
    }
    const result = resolveReply(
      week,
      { source: 'offline', text: '' },
      propose(week, q, ar),
      q,
      ar,
      minutes,
      draft,
    );
    if (result.offer) {
      change(result.offer, minutes);
      set('Buttons');
    }
    say(result.answer);
  }
  const example = (q: string) => {
    edit(q);
    open(undefined);
    requestAnimationFrame(() => input.current?.focus());
  };
  const titles: Record<Panel, string> = {
    more: l('Review the plan', 'مراجعة الخطة'),
    adjust: l('Adjust the report', 'تعديل التقرير'),
    guide: l('Sample planner', 'مخطط تجريبي'),
    tools: l('Try a message', 'جرّب رسالة'),
    agenda: dayLabel(day, ar),
  };
  const available = (next?: Offer) => {
    if (next) change(next, minutes);
    else say(l('That day is full. Try another time.', 'اليوم مزدحم. جرّب وقتًا آخر.'));
  };
  const agenda = upcoming(week, day, true);
  return (
    <>
      {chapter === 'Charts' ? (
        <Analysis
          {...locale}
          week={week}
          chart={chart}
          offer={saved ? undefined : offer}
          openDay={(d) => {
            select(d);
            open('agenda');
          }}
          review={() => set('Buttons')}
          ask={() => set('Composer')}
        />
      ) : (
        <section className="sample-plate">
          {chapter === 'Buttons' ? (
            <>
              <header>
                <h1>{l('Add to calendar', 'أضف إلى التقويم')}</h1>
                <p>
                  {l(
                    'Run the pointer across the apricot button to catch the grain. Try another time, approve it and undo. Changes stay in this sample week.',
                    'حرّك المؤشر فوق الزر لرؤية ملمس الطين. جرّب وقتًا آخر ووافق عليه ثم تراجع. تبقى التغييرات في هذا الأسبوع التجريبي.',
                  )}
                </p>
              </header>
              {reply && <p role="status">{reply}</p>}
              <Invitation
                {...locale}
                offer={offer}
                saved={saved}
                onMore={() => open('more')}
                onSave={approve}
                onEdit={offer.physicsOnly ? () => open('adjust') : undefined}
                onOther={
                  offer.physicsOnly
                    ? () => available(reportOffer(week, minutes, offer.primary.date === dates[0] ? 1 : 0))
                    : undefined
                }
                onUndo={() => {
                  write(undo(week));
                  save(false);
                  say('');
                  draw(undefined);
                }}
                showUndo
                onCancel={reset}
              />
              <div className="studio-line">
                <ClayButton tone="quiet" icon={<RotateCcw size={16} />} onClick={reset}>
                  {l('Reset example', 'إعادة المثال')}
                </ClayButton>
                <ClayButton
                  tone="secondary"
                  icon={<ArrowUpRight className="next" size={17} />}
                  onClick={() => set('Charts')}
                >
                  {l('See the week', 'اعرض الأسبوع')}
                </ClayButton>
              </div>
            </>
          ) : (
            <>
              <header>
                <h1>{l('Message Murshid', 'راسل مرشد')}</h1>
                <p>{guide}</p>
              </header>
              <div className="studio-suggestions">
                {[lesson, question].map((q) => (
                  <button key={q} onClick={() => example(q)}>
                    {q}
                    <ArrowUpRight className="next" size={17} />
                  </button>
                ))}
              </div>
              {reply && <p role="status">{reply}</p>}
              <Composer
                {...locale}
                role="student"
                inputRef={input}
                pending={false}
                onStop={() => edit('')}
                value={text}
                onChange={edit}
                onSend={send}
                online={false}
                onGuide={() => open('guide')}
                onTools={() => open('tools')}
                read={reply || guide}
              />
            </>
          )}
        </section>
      )}
      {dialog && (
        <Sheet ar={ar} title={titles[dialog]} close={() => open(undefined)}>
          {dialog === 'more' && (
            <Details
              {...locale}
              offer={offer}
              apply={saved ? undefined : approve}
              change={!saved && offer.physicsOnly ? () => open('adjust') : undefined}
            />
          )}
          {dialog === 'adjust' && (
            <Adjust {...locale} w={week} current={offer.primary} minutes={minutes} save={change} />
          )}
          {dialog === 'guide' && <p>{guide}</p>}
          {dialog === 'tools' && (
            <div className="studio-suggestions">
              {[lesson, question].map((q) => (
                <button key={q} onClick={() => example(q)}>
                  {q}
                  <ArrowUpRight className="next" size={17} />
                </button>
              ))}
            </div>
          )}
          {dialog === 'agenda' && (
            <>
              <p>{l('Saved schedule in Dubai time', 'الجدول المحفوظ بتوقيت دبي')}</p>
              {agenda.map((row, i) => (
                <section className="part" key={i}>
                  <h3>{titleFor(row.title, ar)}</h3>
                  <p>
                    <bdi dir="ltr">{range(row.start, row.end, ar)}</bdi>
                  </p>
                </section>
              ))}
              {!agenda.length && <p>{l('No saved events.', 'لا توجد مواعيد محفوظة.')}</p>}
            </>
          )}
        </Sheet>
      )}
    </>
  );
}
