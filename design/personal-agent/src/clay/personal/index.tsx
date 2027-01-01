import type { PersonalProps } from '../ports';
import { accept } from '../../plan';
import { Today, Week } from './Agenda';
import { Assignments } from './Assignments';
import { Routine } from './Routine';
import { Connectors, Sharing } from './Access';
import './personal.css';

const pages = {
  today: Today,
  week: Week,
  assignments: Assignments,
  routine: Routine,
  sharing: Sharing,
  connectors: Connectors,
};

export function Personal(props: PersonalProps) {
  const Page = pages[props.page];
  const offer = props.offer && accept(props.week, props.offer) !== props.week ? props.offer : undefined;
  return (
    <div className="clay-personal" data-place={props.page}>
      <Page {...props} offer={offer} />
    </div>
  );
}
