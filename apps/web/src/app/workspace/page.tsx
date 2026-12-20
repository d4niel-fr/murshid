import { redirect } from 'next/navigation';
import { AccountGate } from '@/components/account/account-gate';
import Workspace from '@/components/manager/Workspace';
export const metadata = { title: 'My Murshid', robots: { index: false, follow: false } };
const signInConfigured = Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
export default function Page() {
  // Without sign-in on this deployment there is no personal workspace yet: send visitors to the demo.
  if (!signInConfigured) redirect('/demo?view=self');
  return (
    <AccountGate workspace>
      <Workspace />
    </AccountGate>
  );
}
