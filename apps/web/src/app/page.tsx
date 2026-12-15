import type { Metadata } from 'next';
import Landing from '@/components/classroom/Landing';

const title = 'Murshid · Assignments, study plans and teacher feedback';
const description = 'Students plan homework and hand in their work. Teachers set assignments and give feedback. Try Murshid’s AI study guide for UAE schools in English or Arabic.';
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
