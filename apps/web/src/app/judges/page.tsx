import Landing from '@/components/classroom/Landing';

export const metadata = {
  title: 'For judges: try Murshid in five minutes',
  description: 'A five-minute route through the student, teacher and supervisor demos. No sign-up.',
  alternates: { canonical: '/judges' },
};

export default function Page() {
  return <Landing path="/judges" />;
}
