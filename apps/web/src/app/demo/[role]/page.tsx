import { notFound } from 'next/navigation';
import Desk from '@/components/manager/Workspace';
export const metadata = { title: 'Murshid workspace', robots: { index: false, follow: false } };
export default async function Page({ params }: { params: Promise<{ role: string }> }) {
  const { role } = await params;
  if (role !== 'student' && role !== 'teacher' && role !== 'admin') notFound();
  return <Desk role={role} />;
}
