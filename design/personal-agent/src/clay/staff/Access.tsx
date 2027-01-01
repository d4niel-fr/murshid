import { useId, useState } from 'react';
import { connectorIds, type SchoolConnector } from '@murshid/core/compass';
import { commitSample } from '@/components/judges/week';
import { ClaySwitch } from '../controls';
import { LockKeyhole } from '../glyphs';
import { ClayIcon, type ClayIconName } from '../icons';
import type { StaffProps } from '../ports';
import { Choice } from './Deadline';
import { staffView } from './model';

export function Access({
  week,
  role,
  pending,
  write,
  l,
}: Pick<StaffProps, 'week' | 'role' | 'pending' | 'write' | 'l'>) {
  const { students, grants } = staffView(week, role);
  const [picked, pick] = useState('');
  const [failed, setFailed] = useState(false);
  const key = useId();
  const student = students.find((person) => person.id === picked) ?? students[0];
  const access = grants?.[student?.id];
  if (!student || !access)
    return <p>{l('No sample students available.', 'لا يوجد طلاب في قائمة التجربة.')}</p>;
  const sources: Record<SchoolConnector, { title: string; hint: string; icon: ClayIconName }> = {
    teams: {
      title: l('Microsoft Teams', 'مايكروسوفت تيمز'),
      icon: 'teams',
      hint: l('Assignments and due dates from class.', 'الواجبات ومواعيد تسليمها من الصف.'),
    },
    email: {
      title: l('School email', 'البريد المدرسي'),
      icon: 'mail',
      hint: l('Students choose which notices to review.', 'يختار الطلاب الإشعارات التي يريدون مراجعتها.'),
    },
    calendar: {
      title: l('School calendar', 'تقويم المدرسة'),
      icon: 'calendar',
      hint: l('Lessons from the school timetable.', 'الحصص من الجدول المدرسي.'),
    },
  };
  function update(connector: SchoolConnector, enabled: boolean) {
    if (pending || role !== 'admin' || !access) return;
    const next = commitSample(week, role, {
      kind: 'connector',
      student: student.id,
      connector,
      before: access[connector],
      enabled,
    });
    setFailed(!next);
    if (next) write(next);
  }
  return (
    <>
      <div className="staff-heading">
        <ClayIcon name="connectors" size={80} />
        <div>
          <h1>{l('School access', 'صلاحيات المدرسة')}</h1>
          <p>
            {l('Choose which school sources each student can use.', 'اختاري مصادر المدرسة المتاحة لكل طالب.')}
          </p>
        </div>
      </div>
      <div className="staff-access">
        <section className="staff-person">
          <ClayIcon name="profile" size={65} />
          <Choice
            label={l('Student', 'الطالب')}
            value={student.id}
            disabled={pending}
            choose={(id) => {
              pick(id);
              setFailed(false);
            }}
          >
            {students.map((person) => (
              <option value={person.id} key={person.id}>
                {person.name}
              </option>
            ))}
          </Choice>
          <p>
            {l(
              'Changes apply only to this sample student in this tab. No school accounts are connected.',
              'تسري التغييرات على هذا الطالب التجريبي في هذه الصفحة فقط. لم تُربط أي حسابات مدرسية.',
            )}
          </p>
        </section>
        <section aria-label={student.name}>
          {connectorIds.map((id) => {
            const source = sources[id];
            return (
              <div className="staff-source" key={id}>
                <ClayIcon name={source.icon} size={53} />
                <div>
                  <h2>{source.title}</h2>
                  <p id={key + id}>{source.hint}</p>
                </div>
                <ClaySwitch
                  label={source.title + ' · ' + student.name}
                  aria-describedby={key + id}
                  checked={access[id]}
                  disabled={pending}
                  onCheckedChange={(enabled) => update(id, enabled)}
                />
              </div>
            );
          })}
          {failed && (
            <p role="alert">
              {l('Couldn’t update access. Try again.', 'تعذر تحديث الصلاحيات. حاولي مجددًا.')}
            </p>
          )}
        </section>
      </div>
      <p className="staff-note">
        <LockKeyhole size={17} />
        {l(
          'Students decide whether to share workload estimates. Their calendars and messages stay private.',
          'يقرر الطلاب مشاركة تقديراتهم بأنفسهم. تبقى تقاويمهم ورسائلهم خاصة.',
        )}
      </p>
    </>
  );
}
