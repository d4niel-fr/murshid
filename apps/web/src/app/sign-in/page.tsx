import type { Metadata } from 'next';
import Landing from '@/components/classroom/Landing';

export const metadata: Metadata = {
  title: 'Sign in',
  description: 'Sign in to Murshid with your email, Google or your school Microsoft account.',
  alternates: { canonical: '/sign-in' },
  robots: { index: false, follow: true },
};

export default function SignInPage() {
  return <Landing path="/sign-in" />;
}
