import type { Metadata } from 'next';
import Landing from '@/components/classroom/Landing';
import { breadcrumbLd, jsonLd } from '@/lib/site';

export const metadata: Metadata = {
  title: 'Help and FAQ',
  description: 'Answers about Murshid: how it plans schoolwork from Teams, what teachers and schools see, Arabic support and the browser demo.',
  alternates: { canonical: '/faq' },
};

export default function FaqPage() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(breadcrumbLd([['Help and FAQ', '/faq']]))} />
      <Landing path="/faq" />
    </>
  );
}
