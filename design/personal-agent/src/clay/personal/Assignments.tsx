import { useState } from 'react';
import { dayLabel, editedWeek, student } from '@/components/judges/week';
import { awaiting, grouped, hasDeadline, range, titleFor, type EventRun } from '../../plan';
import { ClayButton } from '../controls';
import { ArrowRight, Check, Plus, Undo2 } from '../glyphs';
import { ClayIcon } from '../icons';
import type { PersonalProps } from '../ports';
import { MoveEditor, TaskEditor } from './Editors';
import { Due, Heading, LinkRow, Proposal } from './shared';
import { StudyFile } from './Agenda';

export function Assignments(props: PersonalProps) {
  const { week, l, ar, pending, openDay, navigate, onUndo, offer } = props;
  const { open, blocks, conflicts } = editedWeek(week);
  const { jobs, journal, access } = student(week);
  const done = jobs.filter((j) => journal.finishes.some((f) => f.id === j.id));
  const [add, create] = useState(false);
  const [moving, move] = useState<EventRun>();
  const incoming = awaiting(week);
  return (
    <>
      <Heading
        icon="tasks"
        title={l('Study list', 'قائمة الدراسة')}
        action={
          <ClayButton
            tone="secondary"
            disabled={pending}
            icon={<Plus size={18} />}
            onClick={() => create(true)}
          >
            {l('Add task', 'أضف مهمة')}
          </ClayButton>
        }
      >
        {l('Plan here. Submit schoolwork in Teams.', 'خطط هنا وسلّم واجبات المدرسة في تيمز.')}
      </Heading>
      <div className="personal-layout">
        <section>
          <div className="personal-section">
            <h2>
              {l('Saved tasks', 'المهام المحفوظة')} <span>· {open.length}</span>
            </h2>
            {!!week.undo.length && (
              <ClayButton compact disabled={pending} tone="quiet" icon={<Undo2 size={17} />} onClick={onUndo}>
                {l('Undo', 'تراجع')}
              </ClayButton>
            )}
          </div>
          {open.map((job) => {
            const personal = journal.personal.some((j) => j.id === job.id);
            const mail = job.subject === 'School email';
            const missing = conflicts.find((c) => c.task.id === job.id)?.minutes;
            const runs = grouped(blocks.filter((b) => b.task.id === job.id));
            return (
              <article key={job.id} className="personal-task">
                <ClayIcon
                  name={job.id === 'lab' ? 'physics' : mail ? 'mail' : personal ? 'tasks' : 'teams'}
                  size={52}
                />
                <div>
                  <small>
                    {mail
                      ? l('School email', 'بريد المدرسة')
                      : personal
                        ? l('Private', 'خاص')
                        : l('Teams', 'تيمز')}
                    {' · '}
                    {job.minutes - (journal.progress[job.id] ?? 0)}
                    {l(' min left', ' دقيقة متبقية')}
                  </small>
                  <h3 dir="auto">{titleFor(job.title, ar)}</h3>
                  {hasDeadline(week, job.id) && <Due date={job.due} by={job.by} ar={ar} l={l} />}
                  {missing && (
                    <p className="personal-alert">
                      {missing}
                      {l(' min still to schedule', ' دقيقة تحتاج للجدولة')}
                    </p>
                  )}
                  {runs.map((run) => (
                    <button
                      key={run.date + run.start}
                      type="button"
                      className="personal-run"
                      onClick={() => openDay(run.date)}
                    >
                      <span>
                        {dayLabel(run.date, ar)} · <bdi dir="ltr">{range(run.start, run.end, ar)}</bdi>
                      </span>
                      <ArrowRight size={16} className="next" />
                    </button>
                  ))}
                  {!!runs.length && (
                    <ClayButton tone="secondary" compact disabled={pending} onClick={() => move(runs[0])}>
                      {l('Move study time', 'نقل وقت الدراسة')}
                    </ClayButton>
                  )}
                </div>
              </article>
            );
          })}
          {!open.length && (
            <p className="personal-empty">
              {offer
                ? l(
                    'Review the suggestion before it goes on this list.',
                    'راجع الاقتراح قبل إضافته إلى هذه القائمة.',
                  )
                : l('Add a task to find time for it this week.', 'أضف مهمة لإيجاد وقت لها هذا الأسبوع.')}
            </p>
          )}
          {done.map((item) => (
            <p className="personal-done" key={item.id}>
              <Check size={18} />
              {l('Finished', 'مكتمل')} · <bdi>{titleFor(item.title, ar)}</bdi>
            </p>
          ))}
          {incoming && offer && !offer.physicsOnly && (
            <LinkRow
              icon="physics"
              title={l('Plan the physics report', 'جدولة تقرير الفيزياء')}
              hint={l('Teams · Unscheduled', 'تيمز · بانتظار الجدولة')}
              go={() => navigate('estimate')}
            />
          )}
          {!access.teams && (
            <LinkRow
              icon="connectors"
              title={l('Teams access is off', 'تيمز غير متاح')}
              hint={l('View school permissions', 'راجع أذونات المدرسة')}
              go={() => navigate('connectors')}
            />
          )}
        </section>
        <aside>
          <Proposal {...props} />
          <LinkRow icon="school" title={l('School inbox', 'صندوق المدرسة')} go={() => navigate('school')} />
          <StudyFile {...props} />
        </aside>
      </div>
      {add && <TaskEditor {...props} close={() => create(false)} />}
      {moving && <MoveEditor {...props} run={moving} close={() => move(undefined)} />}
    </>
  );
}
