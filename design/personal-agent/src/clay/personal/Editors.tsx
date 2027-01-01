import { useState } from 'react';
import { clock, minute, type Hold } from '@murshid/core/compass';
import { noticeTitle } from '@/components/agent/notice';
import { dayLabel, now } from '@/components/judges/week';
import { dates, titleFor, type EventRun } from '../../plan';
import { ClayButton } from '../controls';
import { ClayIcon } from '../icons';
import type { PersonalProps } from '../ports';
import { eventPreview, movePreview, noticeCandidate, privateTitle, taskPreview } from './model';
import { changed, DaySelect, Editor, Impact, TimeInput } from './shared';

type EditorProps = PersonalProps & { close: () => void };

export function EventEditor({
  week,
  l,
  ar,
  day,
  close,
  onProposal,
  pending,
  before,
}: EditorProps & { before?: Hold }) {
  const [label, name] = useState(before?.label ?? '');
  const [date, choose] = useState(before?.date ?? day);
  const [start, from] = useState(clock(before?.start ?? 1020));
  const [end, until] = useState(clock(before?.end ?? 1050));
  const [error, tell] = useState(false);
  const preview = (remove: boolean) => {
    if (pending) return;
    const next = eventPreview(
      week,
      remove
        ? null
        : {
            label,
            date,
            start: minute(start),
            end: minute(end),
            weekly: false,
          },
      before,
    );
    if (!next) return tell(true);
    onProposal(
      next,
      remove
        ? l('Review the removal and any study time that moves.', 'راجع حذف الموعد وتغييرات وقت الدراسة.')
        : l(
            'Here’s where your private event fits. Review the times before saving.',
            'هذا الوقت يناسب موعدك الخاص. راجع الأوقات قبل الحفظ.',
          ),
    );
  };
  return (
    <Editor
      l={l}
      close={close}
      title={before ? l('Edit private event', 'تعديل موعد خاص') : l('New private event', 'موعد خاص جديد')}
    >
      <form
        onChange={() => tell(false)}
        onSubmit={(e) => {
          e.preventDefault();
          preview(false);
        }}
      >
        <p>
          {l(
            'Use sample details only. Your event stays off the class view.',
            'استخدم بيانات تجريبية فقط. لا يظهر الموعد للصف.',
          )}
        </p>
        <label>
          {l('Event name', 'اسم الموعد')}
          <input
            value={label}
            required
            maxLength={80}
            dir="auto"
            placeholder={l('e.g. Piano lesson', 'مثلاً، درس بيانو')}
            onChange={(e) => name(e.currentTarget.value)}
          />
        </label>
        {label.trim() && !privateTitle(label) && (
          <p role="alert">
            {l(
              'Use a short sample title without links or addresses.',
              'استخدم عنوانًا تجريبيًا قصيرًا دون روابط أو عناوين بريد.',
            )}
          </p>
        )}
        <DaySelect title={l('Day', 'اليوم')} value={date} set={choose} ar={ar} />
        <div className="personal-pair">
          <TimeInput title={l('Starts', 'البداية')} value={start} set={from} />
          <TimeInput title={l('Ends', 'النهاية')} value={end} set={until} />
        </div>
        {error && (
          <p role="alert">
            {l(
              'Check the name and choose a different, future time that leaves room for deadlines.',
              'تحقق من الاسم واختر وقتًا آخر في المستقبل يترك مجالًا للتسليم.',
            )}
          </p>
        )}
        <div className="personal-actions">
          <ClayButton type="submit" disabled={pending || !start || !end || !privateTitle(label)}>
            {l('Preview change', 'معاينة التغيير')}
          </ClayButton>
          {before && (
            <ClayButton tone="quiet" disabled={pending} onClick={() => preview(true)}>
              {l('Preview removal', 'معاينة الحذف')}
            </ClayButton>
          )}
        </div>
      </form>
    </Editor>
  );
}

export function MoveEditor({
  week,
  l,
  ar,
  close,
  pending,
  onProposal,
  run,
}: EditorProps & { run: EventRun }) {
  const [day, choose] = useState(run.date);
  const [start, setStart] = useState(clock(run.start));
  const [error, tell] = useState(false);
  return (
    <Editor l={l} close={close} title={l('Move study time', 'نقل وقت الدراسة')}>
      <form
        onChange={() => tell(false)}
        onSubmit={(e) => {
          e.preventDefault();
          if (pending || !run.task) return;
          const next = movePreview(week, run.task, day, minute(start));
          if (!next) return tell(true);
          onProposal(
            next,
            l(
              'Review the new study times. Your deadline stays the same.',
              'راجع أوقات الدراسة الجديدة. يبقى موعد التسليم كما هو.',
            ),
          );
        }}
      >
        <p>
          <bdi>{titleFor(run.title, ar)}</bdi> ·{' '}
          {l('Move all remaining sessions to one day.', 'انقل كل الجلسات المتبقية إلى يوم واحد.')}
        </p>
        <DaySelect title={l('Day', 'اليوم')} value={day} set={choose} ar={ar} />
        <TimeInput title={l('Start in Dubai time', 'البداية بتوقيت دبي')} value={start} set={setStart} />
        {error && (
          <p role="alert">
            {l(
              'Choose a different start within study hours, before the deadline.',
              'اختر بداية أخرى ضمن ساعات المذاكرة قبل التسليم.',
            )}
          </p>
        )}
        <ClayButton type="submit" disabled={!start || pending}>
          {l('Preview move', 'عاين النقل')}
        </ClayButton>
      </form>
    </Editor>
  );
}

export function TaskEditor({
  week,
  ar,
  l,
  pending,
  close,
  write,
  onProposal,
  email,
}: EditorProps & { email?: boolean }) {
  const [title, name] = useState('');
  const [due, date] = useState(dates[3]);
  const [by, hour] = useState('17:00');
  const [effort, estimate] = useState('30');
  const [error, tell] = useState(false);
  const input = { title, due, by: minute(by), minutes: Number(effort) };
  const candidate = email && by ? noticeCandidate(week, input) : undefined;
  const changes = changed(week, candidate);
  const valid =
    !!privateTitle(title) &&
    !!by &&
    (due !== now.day || input.by > now.minute) &&
    input.minutes >= 5 &&
    input.minutes <= 600 &&
    Number.isInteger(input.minutes);
  function submit() {
    if (pending || !valid || changes?.blocked) return;
    if (email) {
      if (!candidate) return tell(true);
      write(
        candidate,
        l('Added the sample notice to your private plan.', 'أضفت الإشعار التجريبي إلى خطتك الخاصة.'),
      );
      return close();
    }
    const next = taskPreview(week, input);
    if (!next) return tell(true);
    onProposal(
      next,
      l(
        'Here’s a study plan before the ' + dayLabel(due, false) + ' deadline.',
        'هذه خطة للمذاكرة قبل موعد التسليم يوم ' + dayLabel(due, true) + '.',
      ),
    );
  }
  return (
    <Editor
      l={l}
      close={close}
      title={
        email ? l('Review an email notice', 'مراجعة إشعار بريدي') : l('New study task', 'مهمة دراسية جديدة')
      }
    >
      <form
        onChange={() => tell(false)}
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <p>
          {email
            ? l(
                'Use the sample subject or type a fictional task. The inbox stays disconnected.',
                'استخدم العنوان التجريبي أو اكتب مهمة وهمية. لن نتصل ببريدك.',
              )
            : l(
                'Use a sample title and a deadline this week. All times are in Dubai.',
                'استخدم عنوانًا تجريبيًا وموعد تسليم هذا الأسبوع بتوقيت دبي.',
              )}
        </p>
        {email && (
          <ClayButton
            tone="secondary"
            icon={<ClayIcon name="mail" size={24} />}
            onClick={() => {
              name(
                noticeTitle(
                  'Subject: ' +
                    l('Prepare for the robotics meeting', 'التحضير لاجتماع الروبوتات') +
                    '\r\n\r\n',
                ) ?? '',
              );
              date(dates[3]);
              hour('15:00');
              estimate('30');
              tell(false);
            }}
          >
            {l('Use sample notice', 'استخدم إشعارًا تجريبيًا')}
          </ClayButton>
        )}
        <label>
          {l('Task title', 'عنوان المهمة')}
          <input
            required
            value={title}
            dir="auto"
            maxLength={90}
            placeholder={l('e.g. Geography review', 'مثلاً، مراجعة الجغرافيا')}
            onChange={(e) => name(e.currentTarget.value)}
          />
        </label>
        <DaySelect ar={ar} title={l('Due day', 'يوم التسليم')} value={due} set={date} />
        <div className="personal-pair">
          <TimeInput title={l('Due time', 'وقت التسليم')} value={by} set={hour} />
          <label>
            {l('Minutes', 'دقائق')}
            <input
              type="number"
              required
              value={effort}
              min={5}
              max={600}
              onChange={(e) => estimate(e.currentTarget.value)}
            />
          </label>
        </div>
        {title.trim() && !privateTitle(title) && (
          <p role="alert">
            {l(
              'Use a short sample title without links or addresses.',
              'استخدم عنوانًا تجريبيًا قصيرًا دون روابط أو عناوين بريد.',
            )}
          </p>
        )}
        {due === now.day && by && input.by <= now.minute && (
          <p role="alert">{l('Choose a future deadline.', 'اختر موعد تسليم في المستقبل.')}</p>
        )}
        <Impact changes={changes} ar={ar} l={l} />
        {error && (
          <p role="alert">
            {l(
              'Check for a duplicate title or allow more time before the deadline.',
              'تأكد من عدم تكرار العنوان أو اترك وقتًا أطول قبل التسليم.',
            )}
          </p>
        )}
        <ClayButton type="submit" disabled={pending || !valid || changes?.blocked}>
          {email ? l('Add to private plan', 'أضف إلى خطتي الخاصة') : l('Preview plan', 'عاين الخطة')}
        </ClayButton>
      </form>
    </Editor>
  );
}
