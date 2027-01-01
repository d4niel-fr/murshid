import { useRef, useState } from 'react';
import { arabicDays, brief, days } from '@/components/judges/week';
import { ClayButton } from '../controls';
import { Check, Copy, Eye, LockKeyhole } from '../glyphs';
import { ClayIcon } from '../icons';
import type { BriefProps, StaffProps } from '../ports';
import { Comparison, Deadline } from './Deadline';
import { deadline } from './model';

type Counts = ReturnType<typeof deadline>;

function Actions({
  counts,
  inline,
  pending,
  minutes,
  onChange,
  ar,
  l,
  navigate,
}: BriefProps & {
  counts: Counts;
  inline?: boolean;
}) {
  const best = counts.best;
  const name = (ar ? arabicDays : days)[best];
  return (
    <div className="staff-actions">
      {best >= 0 && (
        <ClayButton disabled={pending} onClick={() => onChange(best, minutes)}>
          {l('Try ' + name, 'جرّبي ' + name)}
        </ClayButton>
      )}
      {inline && (
        <ClayButton
          icon={<ClayIcon name="teams" size={24} />}
          disabled={pending}
          tone={best >= 0 ? 'secondary' : 'primary'}
          onClick={() => navigate('teacher')}
        >
          {l('Draft for Teams', 'مسودة تيمز')}
        </ClayButton>
      )}
    </div>
  );
}

export function Brief(props: BriefProps) {
  const { ar, l, day, minutes, week } = props;
  const counts = deadline(week, minutes, day, props);
  return (
    <div className="clay-staff staff-brief">
      <section className="staff-pad" aria-label={l('Check a deadline', 'مراجعة موعد التسليم')}>
        <div className="staff-pad-top">
          <div className="staff-subject">
            <ClayIcon name="physics" size={54} />
            <div>
              <h2>{l('Practice problems', 'مسائل تدريبية')}</h2>
              <p>{l('10B · Physics', 'الفيزياء · 10B')}</p>
            </div>
          </div>
          <Deadline {...props} />
        </div>
        <Comparison ar={ar} l={l} counts={counts} day={day} other={counts.best} />
        <Actions {...props} counts={counts} inline />
      </section>
    </div>
  );
}

function Preview({ body, l, pending, day, minutes, onPreview }: StaffProps & { body: string }) {
  const text = useRef<HTMLParagraphElement>(null);
  const [state, setState] = useState<'idle' | 'copying' | 'copied' | 'manual'>('idle');
  async function copy() {
    setState('copying');
    try {
      await navigator.clipboard.writeText(body);
      setState('copied');
    } catch {
      // The offline HTML can lack clipboard access. Leave only the brief selected.
      if (text.current) window.getSelection()?.selectAllChildren(text.current);
      setState('manual');
    }
  }
  const copied = state === 'copied';
  return (
    <section className="staff-preview">
      <div className="staff-letter">
        <div className="staff-letter-top">
          <ClayIcon name="teams" size={45} />
          <h2>{l('Draft for Teams', 'مسودة تيمز')}</h2>
        </div>
        <p ref={text}>{body}</p>
        <div className="staff-actions" role="status">
          <ClayButton
            onClick={copy}
            disabled={pending || state === 'copying'}
            icon={copied ? <Check size={18} /> : <Copy size={18} />}
          >
            {copied ? l('Copied', 'تم النسخ') : l('Copy draft', 'نسخ المسودة')}
          </ClayButton>
          {state === 'manual' && (
            <small>{l('Select the draft and copy it manually.', 'حدّدي المسودة وانسخيها يدويًا.')}</small>
          )}
        </div>
      </div>
      <div className="staff-preview-as">
        <ClayButton
          disabled={pending}
          tone="secondary"
          onClick={() => onPreview({ day, minutes })}
          icon={<Eye size={19} />}
        >
          {l('Preview as Sam', 'معاينة بدور سام')}
        </ClayButton>
        <p>
          {l(
            'Switch to the sample student view. Nothing is sent to Teams.',
            'انتقلي إلى عرض الطالب التجريبي. لن يُرسَل شيء إلى تيمز.',
          )}
        </p>
      </div>
    </section>
  );
}

export function Draft(props: StaffProps) {
  const { week, day, minutes, ar, l } = props;
  const counts = deadline(week, minutes, day, props);
  const body = brief(counts, day, ar);
  return (
    <div className="staff-draft">
      <section>
        <div className="staff-heading">
          <ClayIcon name="physics" size={82} />
          <div>
            <p>{l('10B · Physics', 'الفيزياء · 10B')}</p>
            <h1>{l('Practice problems', 'مسائل تدريبية')}</h1>
          </div>
        </div>
        <Deadline {...props} />
        <Comparison ar={ar} l={l} counts={counts} day={day} other={counts.best} />
        <Actions {...props} counts={counts} />
        <p className="staff-note">
          <LockKeyhole size={17} />
          {l(
            'Only shared estimates count. Personal calendars stay private.',
            'نعتمد على التقديرات المشتركة فقط. تبقى التقاويم الشخصية خاصة.',
          )}
        </p>
      </section>
      <Preview {...props} body={body} key={body} />
    </div>
  );
}
