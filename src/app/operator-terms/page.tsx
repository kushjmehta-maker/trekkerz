import type { Metadata } from 'next';
import { LegalPage } from '@/components/legal/legal-page';
import { company } from '@/lib/legal/company';
import { operatorTerms } from '@/lib/legal/content';

const doc = operatorTerms(company);

export const metadata: Metadata = { title: doc.title, description: doc.description, alternates: { canonical: '/operator-terms' } };

export default function OperatorTermsPage() {
  return <LegalPage document={doc} path="/operator-terms" />;
}
