import { useState } from 'react';
import { ArrowUpRight, Bookmark, CalendarPlus, Check, EyeOff, LockKeyhole } from 'lucide-react';
import {
  allHolds,
  arrange,
  clock,
  ended,
  minute,
  organizerHost,
  overlaps,
  preferences,
  started,
  topics,
  unavailable,
  type DiscoveryCommand,
  type Listing,
  type RecordItem,
  type Student,
  type Topic,
} from '@murshid/core/compass';
import { Glyph, Sheet, Submit, form, useDesk, val } from './workspace-kit';
import { snapshot } from './Explore';
import {
  artFor,
  dueText,
  eventDate,
  explain,
  placeOf,
  skill,
  statusName,
  titleOf,
  topicName,
} from './discovery';

function Interests({ v }: { v: Student }) {
  const { l, send, close } = useDesk();
  const prefs = preferences(v.journal, v.profile);
  const [selected, set] = useState<Topic[]>(prefs.topics);
  return (
    <Sheet title={l('What should I look for?', 'عن ماذا أبحث لك؟')}>
      <form
        onSubmit={form(async (f) => {
          const saved = await send(
            {
              kind: 'discover',
              command: {
                op: 'interests',
                value: {
                  topics: selected,
                  goal: val(f, 'goal'),
                  grade: val(f, 'grade') ? Number(val(f, 'grade')) : undefined,
                },
              },
            },
            l('Your matches are updated.', 'تم تحديث ترشيحاتك.'),
          );
          if (saved) close();
        })}
      >
        <p>
          {l(
            'Pick a few interests or tell me what you want to do. You can change your mind anytime.',
            'اختر اهتماماتك أو اكتب هدفك. يمكنك تعديل اختياراتك في أي وقت.',
          )}
        </p>
        <div className="row">
          {topics.map((t) => (
            <button
              type="button"
              key={t}
              aria-pressed={selected.includes(t)}
              onClick={() => set(selected.includes(t) ? selected.filter((x) => x !== t) : [...selected, t])}
            >
              {selected.includes(t) && <Check />}
              {topicName(t, l)}
            </button>
          ))}
        </div>
        <label>
          {l('A goal of mine', 'هدفي')}
          <textarea
            name="goal"
            maxLength={180}
            rows={3}
            dir="auto"
            defaultValue={prefs.goal}
            placeholder={l('I want to get better at public speaking.', 'أريد أن أتقن التحدث أمام الجمهور.')}
          />
        </label>
        {!v.profile?.grade && (
          <label>
            {l('Grade (optional)', 'الصف (اختياري)')}
            <select name="grade" defaultValue={prefs.grade ?? ''}>
              <option value="">{l('Any grade', 'كل الصفوف')}</option>
              {Array.from({ length: 13 }, (_, i) => (
                <option key={i} value={i + 1}>
                  {l('Grade ', 'الصف ')}
                  {i + 1}
                </option>
              ))}
            </select>
          </label>
        )}
        <p className="opp-lock">
          <LockKeyhole />
          {l(
            'Your school can’t see your interests, goals or shortlist.',
            'لا ترى مدرستك اهتماماتك أو أهدافك أو فرصك المحفوظة.',
          )}
        </p>
        <Submit>{l('Update matches', 'تحديث الترشيحات')}</Submit>
      </form>
    </Sheet>
  );
}
function LinkOut({ x }: { x: Listing }) {
  const { l } = useDesk();
  const host = organizerHost(x.url);
  if (!host) return null;
  const label =
    x.route === 'organizer'
      ? l('Apply with organizer', 'التقديم لدى المنظّم')
      : x.route === 'interest'
        ? l('Register interest', 'أبدِ اهتمامك')
        : x.route === 'coach'
          ? l('View school entry rules', 'شروط مشاركة المدرسة')
          : l('Check with organizer', 'راجع المنظّم');
  return (
    <div className="opp-out">
      <a className="action primary" target="_blank" rel="noopener noreferrer" href={x.url}>
        {label}
        <ArrowUpRight />
      </a>
      <p>
        <bdi>{host}</bdi> ·{' '}
        {l('Opens a new tab. Nothing is submitted here.', 'يفتح في تبويب جديد. لم يرسل مرشد أي بيانات.')}
      </p>
      {x.reference && organizerHost(x.reference) && (
        <a className="opp-reference" rel="noopener noreferrer" target="_blank" href={x.reference}>
          {l('Read the entry details', 'اطّلع على التفاصيل')} <ArrowUpRight />
        </a>
      )}
    </div>
  );
}
function conflictPreview(v: Student, item: Listing) {
  if (!item.date || item.start === undefined || item.end === undefined) return;
  const nextHold = {
    date: item.date,
    start: item.start,
    end: item.end,
    weekly: false,
    label: item.title,
    id: 'preview',
  };
  const before = arrange(v.journal, v.jobs, v.now);
  const after = arrange({ ...v.journal, holds: [...v.journal.holds, nextHold] }, v.jobs, v.now);
  const shifted = before.blocks.filter((b) =>
    overlaps(item, { date: b.date, start: b.at, end: b.end, weekly: false }),
  );
  const work = shifted[0]?.task;
  const next =
    work &&
    after.blocks.find(
      (b) =>
        b.task === work &&
        !before.blocks.some((o) => o.task === work && o.date === b.date && o.at === b.at && o.end === b.end),
    );
  const extra =
    after.conflicts.reduce((n, c) => n + c.minutes, 0) - before.conflicts.reduce((n, c) => n + c.minutes, 0);
  return { work, next, extra, clash: allHolds(v.journal).some((h) => overlaps(item, h)) };
}
export function StudentSheets({ v }: { v: Student }) {
  const { dialog, feed, l } = useDesk();
  if (dialog === 'interests') return <Interests v={v} />;
  if (!dialog.startsWith('pick:')) return null;
  const id = dialog.slice(5);
  const rec = feed.history.find((r) => r.item.id === id);
  const entry = rec?.item ?? feed.items.find((x) => x.id === id);
  if (!entry)
    return (
      <Sheet title={l('Listing unavailable', 'الفرصة غير متاحة')}>
        <p>{l('This event is no longer available.', 'لم تعد هذه الفعالية متاحة.')}</p>
      </Sheet>
    );
  return <Detail key={id} x={entry} v={v} rec={rec} />;
}
type Stage = 'view' | 'join' | 'withdraw' | 'experience' | 'registered' | 'forget' | 'calendar' | 'prepare';
function Detail({ v, x, rec }: { v: Student; x: Listing; rec?: RecordItem }) {
  const { dialog, ar, l, feed, close, busy, send, demo, notice } = useDesk();
  const [stage, step] = useState<Stage>('view');
  const [reserve, protect] = useState(true);
  const [date, chooseDate] = useState(x.date ?? '');
  const match = feed.ranked.find((r) => r.item.id === x.id);
  const school = v.events.find((e) => e.id === x.id);
  const joined = rec?.status === 'joined',
    attended = rec?.status === 'attended',
    applied = rec?.status === 'applied';
  const privateRoster = x.route === 'roster';
  const visible = feed.items.some((i) => i.id === x.id);
  const available = visible && !unavailable(x, v.now);
  const preview = conflictPreview(v, x);
  const title = titleOf(x, l);
  const label = eventDate(x, ar);
  const timeTaken = rec?.holdId && v.journal.holds.some((h) => h.id === rec.holdId);
  const canRecord =
    !!rec && rec.status !== 'hidden' && x.route !== 'interest' && (ended(x, v.now) || !x.date);
  const host = x.publisher || (x.source === 'school' ? l('Your school', 'مدرستك') : '');
  const track = (status: 'saved' | 'hidden' | 'applied') => ({
    op: 'track' as const,
    item: snapshot(x),
    status,
  });
  async function act(command: DiscoveryCommand, message: string) {
    const result = await send({ kind: 'discover', command }, message);
    if (result) close();
  }
  function back() {
    notice('');
    step('view');
  }
  const cancel = (
    <button type="button" onClick={back}>
      {l('Back', 'رجوع')}
    </button>
  );
  if (stage === 'join')
    return (
      <Sheet key={stage} title={l('Join the school list?', 'تنضم إلى قائمة المدرسة؟')}>
        <strong>
          {title} · {label}
        </strong>
        <p>
          {demo
            ? l(
                'Demo only. Your alias will appear on the school list in this browser. No real registration is sent.',
                'تجربة فقط. يظهر اسمك التجريبي في القائمة على هذا المتصفح دون تسجيل حقيقي.',
              )
            : l(
                'The school will see your name on this event’s list. Your goals and calendar stay private. You can withdraw before it starts.',
                'سترى المدرسة اسمك ضمن قائمة الفعالية فقط. تظل أهدافك وتقويمك خاصين. يمكنك الانسحاب قبل البداية.',
              )}
        </p>
        {preview?.clash ? (
          <p className="flag">
            {l(
              'You already have plans then. You can join without adding another time block.',
              'لديك موعد في هذا الوقت. يمكنك الانضمام دون حجز وقت إضافي.',
            )}
          </p>
        ) : (
          <label className="check">
            <input type="checkbox" checked={reserve} onChange={(e) => protect(e.target.checked)} />
            {l('Keep this time free and move my work', 'احجز وقت الفعالية وعدّل خطة مهامي')}
          </label>
        )}
        {reserve && preview && !preview.clash && (
          <div className="opp-fit">
            {preview.work ? (
              <p>
                {l('I’ll move ', 'سأنقل ')}
                <strong>{preview.work.title}</strong>
                {preview.next ? ' → ' + preview.next.date + ' · ' + clock(preview.next.at) : ''}
              </p>
            ) : (
              <p>{l('No planned work overlaps this time.', 'لا توجد مهام مجدولة في هذا الوقت.')}</p>
            )}
            {preview.extra > 0 && (
              <p className="flag">
                {preview.extra}{' '}
                {l(
                  'more minutes won’t fit before your deadlines.',
                  'دقيقة إضافية لا تتّسع قبل مواعيد التسليم.',
                )}
              </p>
            )}
          </div>
        )}
        <div className="row">
          <button
            className="primary"
            disabled={busy}
            onClick={() =>
              act(
                { op: 'join', id: x.id, reserve: !preview?.clash && reserve },
                l('You’re on the school list.', 'أنت الآن في قائمة المدرسة.'),
              )
            }
          >
            {l('Confirm registration', 'تأكيد التسجيل')}
          </button>
          {cancel}
        </div>
      </Sheet>
    );
  if (stage === 'experience')
    return (
      <Sheet key={stage} title={l('Add your experience', 'أضف تجربتك')}>
        <strong>{title}</strong>
        <form
          onSubmit={form((f) => {
            const note = val(f, 'note');
            if (note.length < 2) return notice(l('Describe your contribution.', 'صِف مساهمتك.'));
            return act(
              { op: 'experience', id: x.id, note, attendedOn: val(f, 'day') },
              l('Added to My CV.', 'أُضيفت إلى سيرتك.'),
            );
          })}
        >
          <label>
            {l('When did you take part?', 'متى شاركت؟')}
            <input
              name="day"
              type="date"
              required
              min={x.date}
              max={x.lastDay || x.date || v.now.day}
              defaultValue={rec?.attendedOn || x.date || v.now.day}
            />
          </label>
          <label>
            {l('What did you contribute?', 'ما الذي ساهمت به؟')}
            <textarea
              name="note"
              required
              minLength={2}
              maxLength={400}
              rows={4}
              defaultValue={rec?.note}
              placeholder={l('My role, what I made, and the result…', 'دوري وما أنجزته والنتيجة…')}
              dir="auto"
            />
          </label>
          <label className="check">
            <input type="checkbox" required />
            {l(
              'I took part and this is my own account of what I did.',
              'أؤكد أنني شاركت وأن الوصف يعكس عملي.',
            )}
          </label>
          <div className="row">
            <Submit>{l('Save to My CV', 'أضف إلى سيرتي')}</Submit>
            {cancel}
          </div>
        </form>
      </Sheet>
    );

  if (stage === 'calendar')
    return (
      <Sheet key={stage} title={l('Keep this time free', 'احجز هذا الوقت')}>
        <p>
          {l(
            'Use the time on your confirmation, in Dubai time. This only changes your private plan.',
            'استخدم الوقت في رسالة التأكيد بتوقيت دبي. يتغيّر جدولك الخاص فقط.',
          )}
        </p>
        <form
          onSubmit={form(async (f) => {
            const start = minute(val(f, 'from')),
              end = minute(val(f, 'to'));
            if (start >= end || date < v.now.day || (date === v.now.day && start <= v.now.minute))
              return notice(l('Choose a future time range.', 'حدّد فترة زمنية قادمة.'));
            if (allHolds(v.journal).some((h) => overlaps({ ...x, date, start, end }, h)))
              return notice(
                l(
                  'That overlaps a personal commitment. Try a different time.',
                  'يتعارض مع موعد خاص. اختر وقتًا مختلفًا.',
                ),
              );
            const result = await send(
              { kind: 'discover', command: { op: 'block', id: x.id, date, start, end } },
              l('Time reserved. I checked your plan again.', 'حجزت الوقت وراجعت خطتك.'),
            );
            if (result) close();
          })}
        >
          <label>
            {l('Date', 'التاريخ')}
            <input
              required
              type="date"
              value={date}
              onChange={(e) => chooseDate(e.target.value)}
              min={x.date && x.date > v.now.day ? x.date : v.now.day}
              max={x.lastDay || x.date}
            />
          </label>
          <div className="opp-pair">
            <label>
              {l('From', 'من')}
              <input
                type="time"
                name="from"
                required
                readOnly={joined}
                defaultValue={x.start === undefined ? '' : clock(x.start)}
              />
            </label>
            <label>
              {l('To', 'إلى')}
              <input
                type="time"
                name="to"
                required
                readOnly={joined}
                defaultValue={x.end === undefined ? '' : clock(x.end)}
              />
            </label>
          </div>
          <div className="row">
            <Submit>{l('Add to my week', 'أضف لأسبوعي')}</Submit>
            {cancel}
          </div>
        </form>
      </Sheet>
    );
  if (stage === 'prepare' && x.deadline)
    return (
      <Sheet key={stage} title={l('Make time to apply', 'خصّص وقتًا للتقديم')}>
        <p>
          {l(
            'I’ll save this opportunity and plan a private task before the deadline. You’ll still need to complete the signup.',
            'سأحفظ الفرصة وأخصّص وقتًا لمهمة خاصة قبل نهاية التقديم. أكمل التسجيل بنفسك.',
          )}
        </p>
        <form
          onSubmit={form(async (f) => {
            const result = await send({
              kind: 'discover',
              command: {
                op: 'prepare',
                item: snapshot(x),
                minutes: Number(val(f, 'minutes')),
                lang: ar ? 'ar' : 'en',
              },
            });
            if (result?.role !== 'student') return;
            const work = result.journal.personal.at(-1);
            const plan = arrange(result.journal, result.jobs, result.now),
              first = plan.blocks.find((b) => b.task.id === work?.id);
            notice(
              plan.conflicts.some((c) => c.task.id === work?.id)
                ? l(
                    'Added to Work. You’ll need more free time.',
                    'تمت الإضافة إلى مهامك. تحتاج لمزيد من الوقت.',
                  )
                : l('Planned for ', 'تم التخطيط ليوم ') +
                    (first ? first.date + ' · ' + clock(first.at) : x.deadline!),
            );
            close();
          })}
        >
          <strong>{title}</strong>
          <label>
            {l('Minutes to prepare', 'دقائق التحضير')}
            <input type="number" name="minutes" min={5} max={600} step={5} defaultValue={20} required />
          </label>
          <div className="row">
            <Submit>{l('Add to my plan', 'أضف إلى خطتي')}</Submit>
            {cancel}
          </div>
        </form>
      </Sheet>
    );
  if (stage === 'withdraw' || stage === 'forget' || stage === 'registered') {
    const withdraw = stage === 'withdraw',
      forget = stage === 'forget';
    return (
      <Sheet
        key={stage}
        title={
          withdraw
            ? l('Withdraw from this event?', 'تنسحب من الفعالية؟')
            : forget
              ? l('Remove this record?', 'إزالة هذا السجل؟')
              : l('Did you apply?', 'هل قدّمت طلبك؟')
        }
      >
        <strong>{title}</strong>
        <p>
          {withdraw
            ? l(
                'I’ll remove your name from the school list and release any time reserved when you joined.',
                'سأزيل اسمك من قائمة المدرسة وأحرّر الوقت الذي حُجز عند الانضمام.',
              )
            : forget
              ? l(
                  'This removes the private entry and its CV note. It doesn’t cancel a registration or delete separate tasks.',
                  'يزيل السجل الخاص وملاحظات السيرة فقط. لا يُلغي التسجيل أو يحذف المهام المنفصلة.',
                )
              : l(
                  'Only mark this if you completed the organizer’s application. This private note doesn’t confirm acceptance.',
                  'أكّد فقط إذا أكملت الطلب لدى المنظّم. هذه علامة خاصة ولا تعني قبولك.',
                )}
        </p>
        {rec?.taskId && !withdraw && (
          <p>
            {l(
              'I’ll clear any unfinished application prep for this opportunity.',
              'سأزيل مهمة التحضير غير المكتملة لهذه الفرصة.',
            )}
          </p>
        )}
        <div className="row">
          <button
            className="primary"
            disabled={busy}
            onClick={() =>
              act(
                withdraw
                  ? { op: 'withdraw', id: x.id }
                  : forget
                    ? { op: 'forget', id: x.id }
                    : track('applied'),
                withdraw
                  ? l('You’re off the list.', 'تم الانسحاب.')
                  : forget
                    ? l('Record removed.', 'تمت إزالة السجل.')
                    : l('Marked as applied.', 'تم تسجيل التقديم.'),
              )
            }
          >
            {withdraw
              ? l('Withdraw', 'انسحاب')
              : forget
                ? l('Remove record', 'إزالة السجل')
                : l('Yes, I applied', 'نعم، قدّمت الطلب')}
          </button>
          {cancel}
        </div>
      </Sheet>
    );
  }
  const full = school?.seatsLeft === 0;
  const scheduled = rec?.taskId && v.journal.personal.some((t) => t.id === rec.taskId);
  return (
    <Sheet key={dialog} title={title}>
      <div className={'opp-summary tone-' + x.topic}>
        <div>
          <small>{host}</small>
          <strong>{placeOf(x, l)}</strong>
          {label && <span>{label}</span>}
          <span>
            {joined || attended || applied
              ? statusName(rec!.status, l)
              : full
                ? l('School list full', 'اكتملت الأماكن')
                : visible
                  ? dueText(x, l, ar, v.now)
                  : l('No longer listed', 'لم تعد مدرجة')}
          </span>
          {school?.seatsLeft != null && school.seatsLeft > 0 && available && (
            <span>
              {school.seatsLeft} {l('places left', 'أماكن متبقية')}
            </span>
          )}
        </div>
        <Glyph name={artFor(x.topic)} />
      </div>
      <p>{l(x.details, x.detailsAr || x.details)}</p>
      {attended ? (
        <div className="opp-fit">
          <small>{rec?.attendedOn}</small>
          <p dir="auto">{rec?.note}</p>
        </div>
      ) : (
        <div className="opp-fit">
          <strong>{match ? explain(match, l) : topicName(x.topic, l)}</strong>
          <p>{skill(x.topic, l)}</p>
          {timeTaken ? (
            <p>
              <Check /> {l('Time protected in your week.', 'تم حجز الوقت في أسبوعك.')}
            </p>
          ) : preview?.clash ? (
            <p className="flag">{l('This overlaps a private commitment.', 'يتعارض مع موعد خاص.')}</p>
          ) : preview?.work ? (
            <p>{l('I can move a study block to make room.', 'يمكنني نقل جلسة دراسة لتوفير الوقت.')}</p>
          ) : !preview && x.date && !ended(x, v.now) ? (
            <p>
              {l('Check exact times before adding to your week.', 'تحقّق من التوقيت قبل إضافته إلى أسبوعك.')}
            </p>
          ) : null}
        </div>
      )}
      {!attended && rec?.status !== 'hidden' && (
        <>
          {!privateRoster && available && <LinkOut x={x} />}
          {privateRoster && available && !joined && (
            <button className="primary" onClick={() => step('join')}>
              {l('Register me', 'سجّلني')}
            </button>
          )}
          {joined && !started(x, v.now) && (
            <button onClick={() => step('withdraw')}>{l('Withdraw from list', 'الانسحاب من القائمة')}</button>
          )}
          {!joined && !applied && available && (x.route === 'organizer' || x.route === 'check') && (
            <button onClick={() => step('registered')}>
              <Check />
              {l('I’ve applied', 'قدّمت الطلب')}
            </button>
          )}
          {x.url && x.deadline && available && !applied && !scheduled && (
            <button onClick={() => step('prepare')}>
              <CalendarPlus />
              {l('Make time to apply', 'خصّص وقتًا للتقديم')}
            </button>
          )}
          {scheduled && !applied && (
            <p>
              <Check /> {l('Application added to Work.', 'أُضيف التقديم إلى مهامك.')}
            </p>
          )}
          {((applied && !timeTaken && (!x.date || !ended(x, v.now))) ||
            (joined && !timeTaken && !started(x, v.now))) && (
            <button onClick={() => step('calendar')}>
              <CalendarPlus />
              {l('Reserve time in my week', 'احجز وقتًا في أسبوعي')}
            </button>
          )}
        </>
      )}
      {canRecord && (
        <button className="primary" onClick={() => step('experience')}>
          {attended
            ? l('Edit CV entry', 'تعديل السيرة')
            : l('I took part · Add to CV', 'شاركت · أضف إلى سيرتي')}
        </button>
      )}
      {!rec && available && (
        <div className="row">
          <button
            disabled={busy}
            onClick={() => act(track('saved'), l('Saved to your shortlist.', 'تم الحفظ.'))}
          >
            <Bookmark />
            {l('Save', 'حفظ')}
          </button>
          <button
            className="quiet"
            disabled={busy}
            onClick={() =>
              act(
                track('hidden'),
                l('Hidden. Restore it under Saved.', 'أُخفيت. يمكنك استعادتها من المحفوظات.'),
              )
            }
          >
            <EyeOff />
            {l('Not for me', 'لا تناسبني')}
          </button>
        </div>
      )}
      {rec?.status === 'hidden' ? (
        <button onClick={() => act({ op: 'forget', id: x.id }, l('Restored', 'تمت الاستعادة'))}>
          {l('Show again', 'إظهار مجددًا')}
        </button>
      ) : (
        rec &&
        (!joined || ended(x, v.now)) && (
          <button className="quiet" onClick={() => step('forget')}>
            {l('Remove record', 'إزالة السجل')}
          </button>
        )
      )}
    </Sheet>
  );
}
