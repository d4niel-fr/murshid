import type { Metadata } from 'next';
import { JudgesView } from '@/components/marketing/judges';

export const metadata: Metadata = {
  title: 'For judges: try Murshid in two minutes',
  description: 'No sign-up: open Murshid as the demo student, teacher or school admin, with the steps to try and the guardrails to test.',
  alternates: { canonical: '/judges' },
};

export default function JudgesPage() {
  return <JudgesView />;
}
