import { useId, useState } from 'react';
import { connectorIds, type Action, type SchoolConnector } from '@murshid/core/compass';
import { commitSample, now, student } from '@/components/judges/week';
import { ClayButton, ClaySwitch } from '../controls';
import { Check, ChevronRight, LockKeyhole } from '../glyphs';
import { ClayIcon, type ClayIconName } from '../icons';
import type { PersonalProps } from '../ports';
import { TaskEditor } from './Editors';
import { Heading, LinkRow } from './shared';

function Toggle({
  label,
  hint,
  value,
  disabled,
  set,
}: {
  label: string;
  hint: string;
  value: boolean;
  disabled: boolean;
  set: (next: boolean) => void;
}) {
  const id = useId();
  return (
    <div className="personal-toggle">
      <div>
        <h3>{label}</h3>
        <p id={id}>{hint}</p>
      </div>
      <ClaySwitch
        label={label}
        aria-describedby={id}
        checked={value}
        disabled={disabled}
        onCheckedChange={set}
      />
    </div>
  );
}

export function Sharing({ week, l, write, pending, navigate }: PersonalProps) {
  const { prefs, shareContext, signal, signalDate } = student(week).journal;
  const check = signal === 'support' && signalDate === now.day;
  const reason = prefs.share && !!shareContext;
  function change(action: Action, confirmation: string) {
    if (pending) return;
    const next = commitSample(week, 'student', action);
    if (next) write(next, confirmation);
  }
  return (
    <>
      <Heading icon="privacy" title={l('What teachers can see', 'ما يراه المعلم')}>
        {l(
          'Your appointments, task names and locations stay private.',
          'تبقى مواعيدك وأسماء مهامك وأماكنك خاصة.',
        )}
      </Heading>
      <div className="personal-layout">
        <section>
          <div className="personal-section">
            <h2>{l('Deadline checks', 'مراجعة مواعيد التسليم')}</h2>
          </div>
          <Toggle
            label={l('Share workload estimate', 'شارك تقدير الوقت')}
            hint={l(
              'Let the sample teacher see how much schoolwork fits before a deadline.',
              'دع المعلم التجريبي يعرف مقدار العمل الذي يتسع له وقتك قبل التسليم.',
            )}
            value={prefs.share}
            disabled={pending}
            set={(share) =>
              change(
                { kind: 'settings', prefs: { ...prefs, share } },
                share
                  ? l('Workload sharing is on.', 'فُعّلت مشاركة تقدير الوقت.')
                  : l('Workload sharing and reasons are off.', 'أوقفت مشاركة التقدير والأسباب.'),
              )
            }
          />
          <Toggle
            label={l('Allow a broad reason', 'اسمح بسبب عام')}
            hint={
              prefs.share
                ? l(
                    'A teacher could see “extracurriculars” if they affect a deadline. Details stay private.',
                    'قد يرى المعلم «أنشطة لامنهجية» إذا أثّرت في موعد التسليم. تبقى التفاصيل خاصة.',
                  )
                : l(
                    'Share your workload estimate first to allow a general reason.',
                    'شارك تقدير الوقت أولاً للسماح بسبب عام.',
                  )
            }
            value={reason}
            disabled={!prefs.share || pending}
            set={(enabled) =>
              change(
                { kind: 'context', enabled },
                enabled
                  ? l('General reasons allowed.', 'سمحت بالأسباب العامة.')
                  : l('General reasons hidden.', 'أخفيت الأسباب العامة.'),
              )
            }
          />
          <div className="personal-section">
            <h2>{l('Support today', 'دعم اليوم')}</h2>
          </div>
          <Toggle
            label={l('Ask for a check-in', 'اطلب متابعة')}
            hint={l(
              'Show your name on today’s support list, even when workload sharing is off.',
              'أظهر اسمك في قائمة المتابعة اليوم حتى دون مشاركة تقدير الوقت.',
            )}
            value={check}
            disabled={pending}
            set={(on) =>
              change(
                { kind: 'status', signal: on ? 'support' : 'off' },
                on
                  ? l(
                      'Added a check-in to the sample teacher view.',
                      'أضفت طلب متابعة إلى عرض المعلم التجريبي.',
                    )
                  : l('Removed the sample check-in.', 'أزلت طلب المتابعة التجريبي.'),
              )
            }
          />
        </section>
        <aside>
          <section className="personal-study-note" aria-live="polite">
            <ClayIcon name={check ? 'checkins' : 'school'} size={55} />
            <h2>{l('In the sample class', 'في الصف التجريبي')}</h2>
            <p>
              {prefs.share
                ? reason
                  ? l('Your estimate can include a general reason.', 'يمكن أن يظهر سبب عام مع تقديرك.')
                  : l('Your estimate is shared without reasons.', 'يظهر تقدير الوقت دون أسباب.')
                : l('Your availability is unknown.', 'الوقت المتاح لديك غير معروف.')}
            </p>
            <p>
              {check
                ? l('You’re on today’s check-in list.', 'اسمك في قائمة متابعة اليوم.')
                : l('No check-in requested.', 'لا يوجد طلب متابعة.')}
            </p>
            <small>{l('No message goes to a real teacher.', 'لا تُرسل رسالة إلى معلم حقيقي.')}</small>
          </section>
          <LinkRow
            icon="settings"
            title={l('Switch role to see the class', 'غيّر الدور لعرض الصف')}
            go={() => navigate('settings')}
          />
        </aside>
      </div>
    </>
  );
}

export function Connectors(props: PersonalProps) {
  const { week, l, navigate, openDay, pending } = props;
  const { access } = student(week);
  const [email, review] = useState(false);
  const sources: Record<SchoolConnector, { icon: ClayIconName; name: string; hint: string; go: () => void }> =
    {
      teams: {
        icon: 'teams',
        name: l('Microsoft Teams', 'مايكروسوفت تيمز'),
        hint: l('Class assignments and deadlines', 'واجبات الصف ومواعيد التسليم'),
        go: () => navigate('assignments'),
      },
      calendar: {
        icon: 'calendar',
        name: l('School calendar', 'تقويم المدرسة'),
        hint: l('Lessons from your timetable', 'الحصص من جدولك الدراسي'),
        go: () => openDay(now.day),
      },
      email: {
        icon: 'mail',
        name: l('School email', 'البريد المدرسي'),
        hint: l('Review a sample notice before adding a task', 'راجع إشعارًا تجريبيًا قبل إضافة مهمة'),
        go: () => review(true),
      },
    };
  return (
    <>
      <Heading icon="connectors" title={l('School sources', 'مصادر المدرسة')}>
        {l(
          'The school controls access. This demo uses fictional records.',
          'تُحدّد المدرسة الأذونات. يستخدم العرض سجلات وهمية.',
        )}
      </Heading>
      <div className="personal-layout">
        <section>
          <div className="personal-section">
            <h2>{l('Your access', 'أذوناتك')}</h2>
          </div>
          {connectorIds.map((key) => {
            const source = sources[key];
            return (
              <button
                type="button"
                className="personal-source"
                key={key}
                disabled={!access[key] || (pending && key === 'email')}
                onClick={source.go}
              >
                <ClayIcon name={source.icon} size={49} />
                <span>
                  <b>{source.name}</b>
                  <small>{source.hint}</small>
                </span>
                <strong>{access[key] ? l('Allowed', 'متاح') : l('Off', 'مغلق')}</strong>
                {access[key] ? <ChevronRight size={17} className="next" /> : <LockKeyhole size={16} />}
              </button>
            );
          })}
          {access.email && (
            <ClayButton disabled={pending} onClick={() => review(true)}>
              {l('Review an email notice', 'راجع إشعارًا بريديًا')}
            </ClayButton>
          )}
        </section>
        <aside>
          <section className="personal-study-note">
            <Check size={22} />
            <h2>{l('Sample access only', 'وصول تجريبي فقط')}</h2>
            <p>
              {l(
                'No accounts are connected. Switch to Admin in settings to change these permissions.',
                'لا توجد حسابات مرتبطة. اختر دور المشرف في الإعدادات لتغيير الأذونات.',
              )}
            </p>
            <ClayButton compact tone="secondary" onClick={() => navigate('settings')}>
              {l('Switch role', 'تغيير الدور')}
            </ClayButton>
          </section>
          <LinkRow
            icon="privacy"
            title={l('What teachers can see', 'ما يراه المعلم')}
            go={() => navigate('sharing')}
          />
        </aside>
      </div>
      {email && access.email && <TaskEditor {...props} email close={() => review(false)} />}
    </>
  );
}
