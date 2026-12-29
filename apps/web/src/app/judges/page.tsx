import JudgeDesk from '@/components/judges/JudgeDesk';

export const metadata = {
  title: 'Try Murshid, the student agent',
  description:
    'Let Murshid plan a sample assignment, compare college programmes and check class deadlines. No sign-in required.',
  robots: { index: false, follow: false },
};

export default function Page() {
  return <JudgeDesk />;
}
