import type { Metadata } from 'next';
import { LegalPage } from '@/components/legal/legal-page';
import { company } from '@/lib/legal/company';
import { termsOfUse } from '@/lib/legal/content';

const doc = termsOfUse(company);

export const metadata: Metadata = { title: doc.title, description: doc.description, alternates: { canonical: '/terms' } };

export default function TermsPage() {
  return <LegalPage document={doc} path="/terms" />;
}
