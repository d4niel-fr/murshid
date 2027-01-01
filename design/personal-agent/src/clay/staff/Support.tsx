import { useState } from 'react';
import { commitSample } from '@/components/judges/week';
import { ClayButton } from '../controls';
import { Check, LockKeyhole } from '../glyphs';
import { ClayIcon } from '../icons';
import type { StaffProps } from '../ports';
import { checkIns, staffView } from './model';

export function Support({ week, role, pending, l, navigate, write }: StaffProps) {
  const requests = checkIns(staffView(week, role));
  const [failed, setFailed] = useState(false);
  function review(id: string) {
    if (role !== 'admin' || pending) return;
    const next = commitSample(week, role, { kind: 'review', id });
    setFailed(!next);
    if (next) write(next);
  }
  return (
    <>
      <section className="staff-inbox" data-empty={!requests.length}>
        <ClayIcon name="checkins" size={104} />
        <h1>
          {requests.length
            ? l('Today’s check-ins', 'طلبات المتابعة اليوم')
            : l('No check-ins requested today', 'لا توجد طلبات متابعة اليوم')}
        </h1>
        <p>
          {requests.length
            ? l(
                'Use your school’s approved channel to follow up. This sample sends no messages.',
                'استخدمي قناة المدرسة المعتمدة للمتابعة. لن تُرسل أي رسائل في هذه التجربة.',
              )
            : l(
                'Students can ask for a check-in from Sharing, even if they keep their workload private.',
                'يمكن للطلاب طلب متابعة من صفحة المشاركة حتى لو أبقوا تقديراتهم خاصة.',
              )}
        </p>
        {requests.map((request) => (
          <div className="staff-request" key={request.id}>
            <ClayIcon name="profile" size={44} />
            <div>
              <h2 dir="auto">{request.name}</h2>
              <p>{l('Asked for a check-in', 'طلب متابعة')}</p>
            </div>
            {role === 'admin' &&
              (request.reviewed ? (
                <strong role="status">
                  <Check size={18} />
                  {l('Reviewed today', 'تمت المراجعة اليوم')}
                </strong>
              ) : (
                <ClayButton tone="secondary" compact disabled={pending} onClick={() => review(request.id)}>
                  {l('Mark reviewed', 'تسجيل المراجعة')}
                </ClayButton>
              ))}
          </div>
        ))}
        {failed && (
          <p role="alert">{l('Couldn’t save the review. Try again.', 'تعذّر حفظ المراجعة. حاولي مجددًا.')}</p>
        )}
      </section>
      <p className="staff-note">
        <LockKeyhole size={17} />
        {l(
          'Only students who asked appear here. Their chats and calendars stay private.',
          'تظهر أسماء من طلبوا المتابعة فقط. تبقى محادثاتهم وتقاويمهم خاصة.',
        )}
      </p>
      <div className="staff-actions">
        <ClayButton
          tone="secondary"
          onClick={() => navigate('classes')}
          icon={<ClayIcon name="school" size={24} />}
        >
          {l('View classes', 'عرض الصفوف')}
        </ClayButton>
      </div>
    </>
  );
}
