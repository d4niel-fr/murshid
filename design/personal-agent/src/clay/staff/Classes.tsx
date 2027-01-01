import { useState } from 'react';
import { arabicDays, days } from '@/components/judges/week';
import { dates, formatDay } from '../../plan';
import { ClayButton } from '../controls';
import { LockKeyhole } from '../glyphs';
import { ClayIcon } from '../icons';
import type { StaffProps } from '../ports';
import { Deadline } from './Deadline';
import { classTotals, staffView } from './model';

export function Classes(props: StaffProps) {
  const { week, role, ar, l, pending, navigate, onChange } = props;
  const [{ day, minutes }, setTrial] = useState({ day: props.day, minutes: props.minutes });
  const courses = classTotals(staffView(week, role), minutes);
  const names = ar ? arabicDays : days;
  const weekday = new Intl.DateTimeFormat(ar ? 'ar-AE' : 'en-GB', {
    weekday: ar ? 'narrow' : 'short',
    timeZone: 'UTC',
  });
  const labels = dates.map((date) => weekday.format(new Date(date + 'T12:00:00Z')));
  function draft() {
    if (day !== props.day || minutes !== props.minutes) onChange(day, minutes);
    navigate('teacher');
  }
  return (
    <>
      <div className="staff-class-heading">
        <div className="staff-heading">
          <ClayIcon name="school" size={78} />
          <div>
            <h1>{l('Class deadlines', 'مواعيد التسليم')}</h1>
            <p>
              {formatDay(dates[0], ar)} – {formatDay(dates.at(-1)!, ar)}
            </p>
          </div>
        </div>
        <Deadline
          {...props}
          day={day}
          minutes={minutes}
          onChange={(day, minutes) => setTrial({ day, minutes })}
        />
      </div>
      <p className="staff-class-prompt">
        {l(
          'Choose a day to see how many students have time for the assignment.',
          'اختاري يومًا لمعرفة عدد الطلاب الذين لديهم وقت كافٍ للواجب.',
        )}
      </p>
      {!courses.length && <p>{l('No classes assigned.', 'لا توجد صفوف مسندة إليك.')}</p>}
      {courses.map(({ id, name, fits, total, shared }) => {
        const course =
          ar && id === 'physics' ? 'الفيزياء · 10B' : ar && id === 'robotics' ? 'الروبوتات · 11A' : name;
        return (
          <section className="staff-course" key={id}>
            <div>
              <div className="staff-subject">
                <ClayIcon name={id === 'physics' || id === 'robotics' ? id : 'school'} size={56} />
                <div>
                  <h2>{course}</h2>
                  <p>
                    {l(
                      shared + ' of ' + total + ' shared an estimate',
                      'شارك ' + shared + ' من أصل ' + total + ' تقديراتهم',
                    )}
                  </p>
                </div>
              </div>
              {shared > 0 && (
                <p className="staff-ratio" aria-live="polite" aria-atomic="true">
                  <bdi dir="ltr">
                    {fits[day]}/{shared}
                  </bdi>
                  {l('can finish by ' + names[day], 'يمكنهم الإنهاء بحلول ' + names[day])}
                </p>
              )}
            </div>
            {shared === 0 ? (
              <p>{l('No estimates shared.', 'لم يشارك أحد تقديرًا.')}</p>
            ) : (
              <div className="staff-bars" role="group" aria-label={course}>
                {fits.map((count, index) => {
                  const description = l(
                    names[index] + ', ' + count + ' of ' + shared + ' have enough time',
                    names[index] + '، الوقت يكفي ' + count + ' من أصل ' + shared,
                  );
                  return (
                    <button
                      key={index}
                      type="button"
                      onClick={() => setTrial({ day: index, minutes })}
                      disabled={pending}
                      aria-label={description}
                      title={description}
                      aria-pressed={index === day}
                    >
                      <bdi>{count}</bdi>
                      <span className="staff-column" aria-hidden="true">
                        <span style={{ height: (count / shared) * 100 + '%' }} />
                      </span>
                      <span>{labels[index]}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </section>
        );
      })}
      <p className="staff-note">
        <LockKeyhole size={17} />
        {l(
          'Counts exclude students who chose not to share. Personal calendars stay private.',
          'نستبعد من الحساب الطلاب الذين لم يشاركوا تقديراتهم. تبقى التقاويم الشخصية خاصة.',
        )}
      </p>
      <div className="staff-actions">
        {role === 'teacher' && courses.some((c) => c.id === 'physics') && (
          <ClayButton onClick={draft} disabled={pending} icon={<ClayIcon name="teams" size={23} />}>
            {l('Draft for 10B Physics', 'مسودة للفيزياء 10B')}
          </ClayButton>
        )}
        <ClayButton
          tone="secondary"
          onClick={() => navigate('support')}
          icon={<ClayIcon name="checkins" size={23} />}
        >
          {l('View check-ins', 'عرض طلبات المتابعة')}
        </ClayButton>
      </div>
    </>
  );
}
