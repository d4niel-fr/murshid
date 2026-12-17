import type { Metadata } from 'next';
import Landing from '@/components/classroom/Landing';

const title = 'Murshid · A personal AI manager for every student';
const description = 'Murshid pulls assignments from Microsoft Teams, reshapes study time when life changes and helps teachers choose realistic deadlines while personal calendars stay private.';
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
