import type { Metadata } from 'next';
import Landing from '@/components/site/landing';

export const metadata: Metadata = {
  title: { absolute: 'Murshid · the AI study planner for UAE students and schools' },
  description: 'Murshid plans each student’s week around tests, training and rest, in English and Arabic, with teachers in the loop. Try the student and teacher demos in one click.',
  alternates: { canonical: '/' },
};

export default function HomePage() {
  return <Landing />;
}
