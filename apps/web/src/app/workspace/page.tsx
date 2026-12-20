import { AccountGate } from '@/components/account/account-gate';
import Workspace from '@/components/manager/Workspace';
export const metadata = { title: 'My Murshid', robots: { index: false, follow: false } };
export default function Page() {
  return (
    <AccountGate workspace>
      <Workspace />
    </AccountGate>
  );
}
