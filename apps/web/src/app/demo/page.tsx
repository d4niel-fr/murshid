import { redirect } from 'next/navigation';
import Classroom from '@/components/classroom/Landing';

export const metadata = {
  title: 'Student, teacher and supervisor demos',
  description: 'Try Murshid from a student, teacher or supervisor’s seat.',
  alternates: { canonical: '/demo' },
};
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ view?: string; role?: string }>;
}) {
  const { view, role } = await searchParams;
  if (view === 'self' && (role === 'student' || role === 'teacher' || role === 'admin'))
    redirect('/demo/' + role + '?tour=1');
  return <Classroom path="/demo" demoView={view === 'self' || view === 'call' ? view : ''} />;
}
