import type { Metadata } from 'next';
import { SecurityView } from '@/components/marketing/security';
import { breadcrumbLd, jsonLd } from '@/lib/site';

export const metadata: Metadata = {
  title: 'Security and privacy',
  description: 'How Murshid separates the shared demo from school accounts and limits access to student information.',
  alternates: { canonical: '/security' },
};

export default function SecurityPage() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(breadcrumbLd([['Security and privacy', '/security']]))} />
      <SecurityView />
    </>
  );
}
