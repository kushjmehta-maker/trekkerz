import type { Metadata } from 'next';
import { LegalPage } from '@/components/legal/legal-page';
import { company } from '@/lib/legal/company';
import { refundPolicy } from '@/lib/legal/content';

const doc = refundPolicy(company);

export const metadata: Metadata = { title: doc.title, description: doc.description, alternates: { canonical: '/refunds' } };

export default function RefundsPage() {
  return <LegalPage document={doc} path="/refunds" />;
}
