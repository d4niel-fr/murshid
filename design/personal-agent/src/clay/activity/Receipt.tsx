import { adviceLabel, type Advice } from '@/components/judges/cloud';
import type { Localise, Role } from '../../Presence';
import { ChevronRight, RotateCcw } from '../glyphs';
import { ClayIcon } from '../icons';
import './receipt.css';

type ReceiptProps = {
  onOpen: () => void;
  advice?: Advice;
  role: Role;
  l: Localise;
  teams: boolean;
  ar: boolean;
  retry?: () => void;
  visual?: 'model' | 'local';
};

export function SourceIcons() {
  return (
    <span className="clay-source-pair" aria-hidden="true">
      <ClayIcon name="teams" size={25} />
      <ClayIcon name="calendar" size={25} />
    </span>
  );
}

export function Receipt({ onOpen, advice, role, l, teams, ar, retry, visual }: ReceiptProps) {
  const sources =
    role === 'teacher'
      ? l('Class availability', 'أوقات الصف المتاحة')
      : role === 'admin'
        ? l('School permissions', 'صلاحيات المدرسة')
        : teams
          ? l('Sample Teams & calendar', 'تيمز والتقويم التجريبيان')
          : l('Sample calendar', 'التقويم التجريبي');
  const paired = role === 'student' && teams;
  const icon = role === 'teacher' ? 'team' : role === 'admin' ? 'privacy' : 'calendar';
  const model = advice?.source === 'model' ? adviceLabel(advice, ar) : undefined;
  const fallback = advice?.source === 'offline' || advice?.source === 'limit';

  // Charts use the sample week's numbers. Only the view selection can come from a model.
  const provenance =
    visual === 'local' ? (
      l('Local chart', 'رسم محلي')
    ) : visual === 'model' ? (
      <>
        {l('Chart via ', 'اختار الرسم ')}
        <bdi>{model || l('AI', 'الذكاء الاصطناعي')}</bdi>
      </>
    ) : (
      model && <bdi>{model}</bdi>
    );

  return (
    <div className="clay-receipt" dir={ar ? 'rtl' : 'ltr'}>
      <button className="clay-receipt__open" type="button" onClick={onOpen}>
        {paired ? <SourceIcons /> : <ClayIcon name={icon} size={24} />}
        <span className="clay-receipt__text">
          <span className="clay-receipt__hint">{l('View sources, ', 'عرض المصادر، ')}</span>
          {provenance && paired ? (
            <>
              <span className="clay-receipt__name">{sources}</span>
              <span className="clay-receipt__short" title={sources}>
                {l('2 sources', 'مصدران')}
              </span>
            </>
          ) : (
            sources
          )}
          {provenance && <span className="clay-receipt__origin"> · {provenance}</span>}
        </span>
        <ChevronRight className="next" size={13} />
      </button>
      {fallback && (
        <div className="clay-receipt__fallback">
          <span>
            {advice.source === 'limit'
              ? l('AI limit reached.', 'بلغت حد استخدام الذكاء الاصطناعي.')
              : l('AI unavailable.', 'الذكاء الاصطناعي غير متاح.')}
            {!visual && l(' Using the local planner.', ' أستخدم المخطّط المحلي.')}
          </span>
          {retry && (
            <button className="clay-receipt__retry" type="button" onClick={retry}>
              <RotateCcw size={14} />
              {l('Retry', 'أعد المحاولة')}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
