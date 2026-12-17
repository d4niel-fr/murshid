import type { Metadata } from 'next';
import { PrivacyView } from '@/components/marketing/privacy';
import { breadcrumbLd, jsonLd } from '@/lib/site';

export const metadata: Metadata = {
  title: 'Privacy and cookies',
  description: 'What your school sees, what stays private and how to clear the browser demo.',
  alternates: { canonical: '/privacy' },
};

export default function PrivacyPage() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(breadcrumbLd([['Privacy and cookies', '/privacy']]))} />
      <PrivacyView />
    </>
  );
}
