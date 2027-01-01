import type { Localise } from '../../Presence';
import { Check } from '../glyphs';
import { ClayIcon } from '../icons';
import { Dots } from './Dots';
import './intro.css';

function SampleCheck({ source, label }: { source: 'teams' | 'calendar'; label: string }) {
  return (
    <div className="clay-intro-activity__row">
      <ClayIcon name={source} size={29} />
      <span>{label}</span>
      <span className="clay-intro-activity__mark" aria-hidden="true">
        <Dots />
        <Check size={15} />
      </span>
    </div>
  );
}

/** The parent replaces this recap of the sample week as soon as the opening is ready. */
export function IntroActivity({ l, teams, draft = false }: { l: Localise; teams: boolean; draft?: boolean }) {
  return (
    <div className="clay-intro-activity" role="status">
      {teams && (
        <SampleCheck
          source="teams"
          label={
            draft
              ? l('Found Ms Ali’s sample draft', 'وجدت مسودة الأستاذة علي التجريبية')
              : l('Found a sample Teams task', 'وجدت واجبًا تجريبيًا في تيمز')
          }
        />
      )}
      <SampleCheck source="calendar" label={l('Checked the sample calendar', 'راجعت التقويم التجريبي')} />
    </div>
  );
}
