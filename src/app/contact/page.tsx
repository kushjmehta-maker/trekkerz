import type { Metadata } from 'next';
import { LegalHeader, LegalNav } from '@/components/legal/legal-page';
import { t } from '@/lib/i18n';
import { company } from '@/lib/legal/company';

export const metadata: Metadata = { title: t('contact.title'), description: t('contact.metaDescription'), alternates: { canonical: '/contact' } };

function Email({ address }: { address: string }) {
  if (address.startsWith('[')) return <span>{address}</span>;
  return (
    <a href={`mailto:${address}`} className="text-primary underline-offset-4 hover:underline">
      {address}
    </a>
  );
}

export default function ContactPage() {
  return (
    <article className="mx-auto w-full max-w-2xl space-y-8 px-4 py-10">
      <LegalHeader title={t('contact.title')} />
      <dl className="space-y-5">
        <div className="space-y-1">
          <dt className="font-semibold">{t('contact.support')}</dt>
          <dd>
            <Email address={company.supportEmail} />
          </dd>
          <dd className="text-sm text-muted-foreground">{t('contact.supportNote')}</dd>
        </div>
        <div className="space-y-1">
          <dt className="font-semibold">{t('contact.privacy')}</dt>
          <dd>
            <Email address={company.privacyEmail} />
          </dd>
        </div>
        <div className="space-y-1">
          <dt className="font-semibold">{t('contact.grievance')}</dt>
          {company.grievanceOfficer ? <dd>{company.grievanceOfficer}</dd> : null}
          <dd>
            <Email address={company.grievanceEmail} />
          </dd>
        </div>
        <div className="space-y-1">
          <dt className="font-semibold">{company.address ? t('contact.office') : t('contact.business')}</dt>
          <dd>{company.legalName}</dd>
          {company.address ? <dd>{company.address}</dd> : null}
        </div>
      </dl>
      <section aria-labelledby="emergency-title" className="space-y-2 rounded-card border border-warning-foreground/25 bg-warning p-4 text-warning-foreground">
        <h2 id="emergency-title" className="font-semibold">
          {t('contact.emergencyTitle')}
        </h2>
        <p>{t('contact.emergency')}</p>
      </section>
      <LegalNav current="/contact" />
    </article>
  );
}
