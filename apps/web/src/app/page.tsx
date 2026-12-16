import type { Metadata } from 'next';
import Landing from '@/components/classroom/Landing';

const title = 'Murshid · Schoolwork, schedules and teacher feedback';
const description = 'Murshid manages schoolwork between students and teachers, keeps materials with assignments and fits deadlines around life after school.';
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
