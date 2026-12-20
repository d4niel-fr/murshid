import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { Suspense } from 'react';
import { CheckoutView } from '@/components/marketing/checkout';

export const metadata: Metadata = {
  title: 'Checkout: Single plan',
  description: 'Get Murshid Single for one student: AED 29 a month or AED 249 a year.',
  robots: { index: false, follow: true },
  alternates: { canonical: '/checkout' },
};

export default function CheckoutPage() {
  // accounts open with the first pilot schools; until then the plan page explains how to get Murshid
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) redirect('/welcome');
  return <Suspense fallback={null}><CheckoutView /></Suspense>;
}
