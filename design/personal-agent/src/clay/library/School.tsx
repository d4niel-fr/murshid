import { useState } from 'react';
import { occurs } from '@murshid/core/compass';
import { student } from '@/components/judges/week';
import { dateLabel, teamWork } from '@/components/agent/decisions';
import { handover } from '@/components/agent/documents';
import { awaiting, dates, range, reportOffer, time, titleFor, grouped, schedule } from '../../plan';
import { ClayButton } from '../controls';
import { ClayIcon } from '../icons';
import { ArrowRight, CalendarPlus, ChevronRight, FilePlus2 } from '../glyphs';
import { Heading, Privacy, Row, type PageProps } from './Shared';

export function School({ week, ar, l, offer, pending, openDay, onProposal, navigate }: PageProps) {
  const v = student(week);
  const report = awaiting(week) ? week.campus.work[0] : undefined;
  const proposed = offer?.physicsOnly && offer.draft.basedOn === week.revision ? offer : undefined;
  const [mins, set] = useState(() =>
    proposed ? (student(proposed.draft.week).jobs.find((j) => j.id === 'lab')?.minutes ?? 90) : 90,
  );
  const plan =
    report &&
    (proposed && student(proposed.draft.week).jobs.find((j) => j.id === 'lab')?.minutes === mins
      ? proposed
      : reportOffer(week, mins));
  const lessons = dates.flatMap((day) =>
    (v.journal.school ?? [])
      .filter((slot) => occurs(slot, day) && (day !== v.now.day || slot.end > v.now.minute))
      .map((slot) => ({ ...slot, day })),
  );
  const tasks = teamWork(v);
  const study = grouped(schedule(week));
  return (
    <>
      <Heading
        icon="school"
        title={v.classes.map((c) => titleFor(c, ar)).join(' · ') || l('My school', 'مدرستي')}
      >
        {l(
          'Assignments and lessons from your sample school. All times are in Dubai.',
          'تكليفات ودروس مدرستك التجريبية بتوقيت دبي.',
        )}
      </Heading>
      <div className="lib-layout lib-school">
        <section className="lib-sheet">
          <div className="lib-line">
            <ClayIcon name="teams" size={35} />
            <strong>{l('Teams assignments', 'تكليفات تيمز')}</strong>
          </div>
          {report && (
            <div className="lib-report">
              <h2>{titleFor(report.title, ar)}</h2>
              <p>
                {l('Due ', 'التسليم ') + dateLabel(report.due, ar)} ·{' '}
                <bdi dir="ltr">{time(report.by, ar)}</bdi>
              </p>
              <label>
                {l('How much time do you need?', 'كم من الوقت تحتاج؟')}
                <select value={mins} onChange={(e) => set(Number(e.target.value))}>
                  {[30, 60, 90, 120, 150, 180].map((n) => (
                    <option key={n} value={n}>
                      {n + l(' minutes', ' دقيقة')}
                    </option>
                  ))}
                </select>
              </label>
              {plan ? (
                <>
                  <p className="lib-fit">
                    {l('First session', 'الجلسة الأولى')} · {dateLabel(plan.primary.date, ar)} ·{' '}
                    <bdi dir="ltr">{time(plan.primary.start, ar)}</bdi>
                  </p>
                  <ClayButton
                    icon={<CalendarPlus size={17} />}
                    disabled={pending}
                    onClick={() =>
                      onProposal(
                        plan,
                        l(
                          'Here’s where ' +
                            mins +
                            ' minutes of physics would fit before the deadline. Review the times before saving.',
                          'هذه أوقات مقترحة لتقرير الفيزياء لمدة ' +
                            mins +
                            ' دقيقة قبل التسليم. راجعها قبل الحفظ.',
                        ),
                      )
                    }
                  >
                    {l('Review plan', 'مراجعة الخطة')}
                  </ClayButton>
                </>
              ) : (
                <>
                  <p role="status">
                    {l(
                      'That much time won’t fit before the deadline. Check your study hours.',
                      'لا يتّسع الوقت قبل التسليم. راجع ساعات المذاكرة.',
                    )}
                  </p>
                  <ClayButton tone="secondary" onClick={() => navigate('routine')}>
                    {l('Review routine', 'مراجعة الروتين')}
                  </ClayButton>
                </>
              )}
            </div>
          )}
          {tasks.map((job, i) => {
            const slot = study.find((s) => s.title === job.title && s.due === job.due && s.by === job.by);
            return (
              <Row
                key={i}
                icon="tasks"
                title={titleFor(job.title, ar)}
                detail={l('Due ', 'التسليم ') + dateLabel(job.due, ar) + ' · ' + time(job.by, ar)}
                onClick={() => (slot ? openDay(slot.date) : navigate('assignments'))}
              />
            );
          })}
          {!report && !tasks.length && (
            <p className="lib-message">
              {v.access.teams
                ? l('No open school assignments.', 'لا توجد تكليفات مدرسية معلّقة.')
                : l(
                    'Teams access is off for this sample account.',
                    'صلاحية تيمز معطلة لهذا الحساب التجريبي.',
                  )}
            </p>
          )}
          {!report && (
            <ClayButton
              compact
              tone="secondary"
              icon={<ArrowRight className="next" size={16} />}
              onClick={() => navigate(v.access.teams ? 'assignments' : 'connectors')}
            >
              {v.access.teams ? l('Open tasks', 'فتح المهام') : l('Check access', 'مراجعة الصلاحيات')}
            </ClayButton>
          )}
        </section>
        <section>
          <h2>{l('Upcoming lessons', 'الدروس المقبلة')}</h2>
          {lessons.map(({ id, label, start, end, day }) => (
            <button key={day + id} className="lib-class" onClick={() => openDay(day)}>
              <span>
                <strong>{dateLabel(day, ar)}</strong>
                <small>{titleFor(label, ar)}</small>
              </span>
              <bdi dir="ltr">{range(start, end, ar)}</bdi>
              <ChevronRight size={16} className="next" />
            </button>
          ))}
          {!lessons.length && (
            <p className="lib-message">
              {v.access.calendar
                ? l('No more lessons this week.', 'لا دروس أخرى هذا الأسبوع.')
                : l('School calendar access is off.', 'صلاحية التقويم المدرسي معطّلة.')}
            </p>
          )}
          <Row
            icon="connectors"
            title={l('School sources', 'مصادر المدرسة')}
            detail={l('Review access and sharing', 'مراجعة الصلاحيات والمشاركة')}
            onClick={() => navigate('connectors')}
          />
        </section>
      </div>
      <Privacy>
        {l(
          'Reviewing a plan leaves your calendar and Teams assignment unchanged.',
          'لن تتغير مواعيدك أو تكليفات تيمز عند مراجعة الخطة.',
        )}
      </Privacy>
    </>
  );
}

export function Team({ ar, l, week, canInvite, onInvite, pending, edit, navigate }: PageProps) {
  const tasks = teamWork(student(week));
  const [choice, choose] = useState(0);
  const selected = tasks[choice];
  const doc = handover(selected, ar);
  doc.title = titleFor(doc.title, ar);
  if (ar && selected?.subject === 'Physics') doc.subtitle = doc.subtitle.replace('Physics', 'الفيزياء');
  return (
    <>
      <Heading icon="team" title={l('A brief for your team', 'موجز لفريقك')}>
        {l(
          'Agree on the work, decide who owns each part and set a time to review it.',
          'اتّفقوا على العمل وحدّدوا مسؤولية كل عضو وموعد المراجعة.',
        )}
      </Heading>
      <div className="lib-layout lib-school">
        <section className="lib-sheet">
          {tasks.length > 0 && (
            <label>
              {l('Choose schoolwork', 'اختر عملًا مدرسيًا')}
              <select value={choice} onChange={(e) => choose(Number(e.target.value))}>
                {tasks.map((t, i) => (
                  <option value={i} key={i}>
                    {titleFor(t.title, ar)}
                  </option>
                ))}
                <option value={-1}>{l('New project', 'مشروع جديد')}</option>
              </select>
            </label>
          )}
          <h2>{doc.title}</h2>
          <p>{doc.subtitle}</p>
          <ol className="lib-order">
            {doc.sections.map((s) => (
              <li key={s.heading}>{s.heading}</li>
            ))}
          </ol>
          <ClayButton icon={<FilePlus2 size={17} />} onClick={() => edit(doc)}>
            {l('Draft team brief', 'إنشاء موجز الفريق')}
          </ClayButton>
        </section>
        <aside className="lib-note">
          <ClayIcon name={canInvite ? 'robotics' : 'school'} size={62} />
          {canInvite ? (
            <>
              <h2>{l('Robotics club', 'نادي الروبوتات')}</h2>
              <p>
                {l(
                  'Tonight’s sample invite overlaps physics. See how both could fit.',
                  'تتعارض دعوة الليلة التجريبية مع الفيزياء. راجع كيف يمكنك حضور الاثنين.',
                )}
              </p>
              <ClayButton compact tone="secondary" disabled={pending} onClick={onInvite}>
                {l('Review sample invite', 'مراجعة الدعوة التجريبية')}
              </ClayButton>
            </>
          ) : (
            <>
              <h2>{l('From your class', 'من صفّك')}</h2>
              <p>
                {l(
                  'You can start from an open school assignment or write a new brief.',
                  'يمكنك البدء من تكليف مدرسي مفتوح أو كتابة موجز جديد.',
                )}
              </p>
              <ClayButton compact tone="secondary" onClick={() => navigate('school')}>
                {l('See schoolwork', 'عرض التكليفات')}
              </ClayButton>
            </>
          )}
        </aside>
      </div>
      <Privacy>
        {l(
          'Your brief leaves out personal calendar entries. Nothing is sent to classmates.',
          'لا يتضمّن الموجز مواعيدك الخاصة. لن نرسل شيئًا إلى زملائك.',
        )}
      </Privacy>
    </>
  );
}
