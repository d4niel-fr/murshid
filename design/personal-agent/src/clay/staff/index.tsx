import type { StaffProps } from '../ports';
import { Access } from './Access';
import { Classes } from './Classes';
import { Draft } from './Draft';
import { Support } from './Support';
import './staff.css';

export { Brief } from './Draft';
export type { BriefProps, StaffProps } from '../ports';

export function Staff(props: StaffProps) {
  const { role, page } = props;
  if ((page === 'teacher' && role !== 'teacher') || (page === 'access' && role !== 'admin')) return null;
  const Page = { teacher: Draft, classes: Classes, support: Support, access: Access }[page];
  return (
    <div className="clay-staff" data-staff={page}>
      <Page {...props} />
    </div>
  );
}
