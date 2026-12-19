import type { Metadata } from 'next';
import { LegalPage } from '@/components/legal/legal-page';
import { company } from '@/lib/legal/company';
import { privacyPolicy } from '@/lib/legal/content';

const doc = privacyPolicy(company);

export const metadata: Metadata = { title: doc.title, description: doc.description, alternates: { canonical: '/privacy' } };

export default function PrivacyPage() {
  return <LegalPage document={doc} path="/privacy" />;
}
