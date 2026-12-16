import type { Metadata } from 'next';
import Landing from '@/components/classroom/Landing';

const title = 'Murshid · Assignments, study plans and teacher feedback';
const description = 'Teachers post homework once. Murshid schedules study time around school and activities, reminds students and keeps feedback with their work. Try Murshid’s AI study guide for UAE schools in English or Arabic.';
export const metadata: Metadata = {
  title: { absolute: title },
  description,
  openGraph: { title, description, url: '/' },
  twitter: { card: 'summary_large_image', title, description },
  alternates: { canonical: '/' },
};

export default function HomePage() {
  return <Landing />;
}
