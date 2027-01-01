import { useState } from 'react';
import { brief, type Week } from '@/components/judges/week';
import type { Localise } from '../../Presence';
import { SessionStrip, TimeSummary } from '../../Invitation';
import { intervals } from '../proposal/intervals';
import { range, type Offer } from '../../plan';
import { ClaySwitch } from '../controls';
import { ClayIcon } from '../icons';
import { Check, LockKeyhole } from '../glyphs';
import { Comparison } from '../staff/Deadline';
import { Access } from '../staff/Access';
import { dinnerRequest, type tourEstimates, type tourPlan } from './sample';

type Words = { ar: boolean; l: Localise };
type Scenario = ReturnType<typeof tourPlan>;
type Classroom = ReturnType<typeof tourEstimates>;

function Assignment({ l, plan }: { l: Localise; plan: Scenario }) {
  return (
    <div className="tour-card tour-assignment">
      <div className="tour-source">
        <ClayIcon name="teams" size={34} />
        {l('Sample Teams · Class 10B', 'تيمز التجريبي · الصف 10B')}
      </div>
      <ClayIcon name="physics" size={100} />
      <h2>{l('Physics lab report', 'تقرير مختبر الفيزياء')}</h2>
      <p>{l('Due Wednesday at 9:00 am', 'التسليم الأربعاء، 9:00 صباحًا')}</p>
      <div className="tour-paper-line">
        <ClayIcon name="routine" size={34} />
        {l(plan.minutes + ' minutes of work', plan.minutes + ' دقيقة عمل')}
      </div>
    </div>
  );
}

function StudyBlocks({ ar, l, offer, revised }: Words & { offer: Offer; revised: boolean }) {
  const [details, expand] = useState(false);
  const group = offer.primary;
  return (
    <>
      <div className="tour-sam">
        <b>{l('Sam', 'سام')}</b>
        <p>
          {revised
            ? l(
                dinnerRequest,
                'لديّ عشاء الليلة من السادسة إلى السابعة. هل يمكننا نقل الفيزياء إلى ما بعد العشاء؟',
              )
            : l(
                'Can you plan my physics lab report for tonight?',
                'هل يمكنك ترتيب وقت لتقرير الفيزياء الليلة؟',
              )}
        </p>
      </div>
      <div className="invitation proposal">
        <div className="tour-card tour-plan">
          <TimeSummary group={group} l={l} ar={ar} onClick={() => expand(!details)} />
          <SessionStrip group={group} l={l} ar={ar} onDetails={() => expand(!details)} />
          {details && (
            <ul className="tour-periods">
              {intervals(group, l).map((p) => (
                <li key={p.start}>
                  {p.name}
                  <bdi dir="ltr">{range(p.start, p.end, ar)}</bdi>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </>
  );
}

function Consent({
  ar,
  l,
  plan,
  share,
  change,
}: Words & { plan: Scenario; share: boolean; change: (value: boolean) => void }) {
  const group = plan.later.primary;
  return (
    <div className="tour-card">
      <div className="tour-saved">
        <Check size={18} />
        {l('Added to the practice calendar', 'أُضيف إلى التقويم التجريبي')}
      </div>
      <div className="tour-subject">
        <ClayIcon name="physics" size={54} />
        <div>
          <h2>{l('Physics lab report', 'تقرير مختبر الفيزياء')}</h2>
          <bdi dir="ltr">{range(group.start, group.end, ar)}</bdi>
        </div>
      </div>
      <div className="tour-switch">
        <ClayIcon name="privacy" size={48} />
        <strong>{l('Share workload estimate', 'مشاركة تقدير العبء الدراسي')}</strong>
        <ClaySwitch
          label={l('Share workload estimate', 'مشاركة تقدير العبء الدراسي')}
          checked={share}
          onCheckedChange={change}
        />
      </div>
      <p role="status" className="tour-note">
        {share
          ? l(
              'Sam’s estimate now counts. Dinner and study times stay private.',
              'يُحتسب تقدير سام الآن. تبقى مواعيد العشاء والدراسة خاصة.',
            )
          : l(
              'Sharing is off. Leave it off or try the switch to include Sam in the class count.',
              'المشاركة متوقفة. يمكنك تركها أو تفعيلها لاحتساب تقدير سام ضمن الصف.',
            )}
      </p>
    </div>
  );
}

function ClassCheck({ ar, l, classroom, later }: Words & { classroom: Classroom; later: boolean }) {
  const { counts, shared } = classroom;
  return (
    <div className="tour-card clay-staff">
      <div className="tour-subject">
        <ClayIcon name="school" size={56} />
        <div>
          <h2>{l('Practice problems', 'مسائل تدريبية')}</h2>
          <p>
            {l(
              'Physics · Class 10B · ' + counts.minutes + ' min',
              'الفيزياء · الصف 10B · ' + counts.minutes + ' دقيقة',
            )}
          </p>
        </div>
      </div>
      <Comparison ar={ar} l={l} day={1} other={later ? 3 : undefined} counts={{ ...counts, shared }} />
      <div className="tour-paper-line">
        <LockKeyhole size={19} />
        {l('Only shared estimates count.', 'نحتسب التقديرات المشتركة فقط.')}
      </div>
    </div>
  );
}

function Draft({ ar, l, classroom, stop }: Words & { classroom: Classroom; stop: () => void }) {
  return (
    <div className="tour-card tour-draft">
      <div className="tour-source">
        <ClayIcon name="teams" size={36} />
        {l('Teams assignment · Draft', 'واجب تيمز · مسودة')}
      </div>
      <textarea
        key={String(ar)}
        aria-label={l('Edit the practice assignment', 'تعديل الواجب التجريبي')}
        rows={5}
        maxLength={700}
        defaultValue={brief(classroom.counts, 3, ar)}
        onFocus={stop}
      />
      <p>{l('Try editing this draft. Nothing will be sent.', 'جرّب تعديل المسودة. لن يتم إرسال شيء.')}</p>
    </div>
  );
}

function SchoolAccess({ ar, l, week }: Words & { week: Week }) {
  const [sandbox, write] = useState(week);
  return (
    <div className="tour-card tour-access clay-staff" data-staff="access">
      <Access week={sandbox} role="admin" pending={false} l={l} write={write} />
      <div className="visually-hidden" role="status">
        {sandbox.revision !== week.revision &&
          (ar ? 'تم تغيير صلاحيات الطالب التجريبي' : 'Practice access updated')}
      </div>
    </div>
  );
}

export function TourScenes(
  props: Words & {
    step: number;
    plan: Scenario;
    classroom: Classroom;
    share: boolean;
    change: (value: boolean) => void;
    stop: () => void;
  },
) {
  const { step, plan, classroom } = props;
  switch (step) {
    case 0:
      return <Assignment {...props} />;
    case 1:
    case 2:
      return <StudyBlocks {...props} offer={step === 1 ? plan.report : plan.later} revised={step === 2} />;
    case 3:
      return <Consent {...props} />;
    case 4:
    case 5:
      return <ClassCheck {...props} later={step === 5} />;
    case 6:
      return <Draft {...props} />;
    default:
      return <SchoolAccess {...props} week={classroom.week} />;
  }
}
