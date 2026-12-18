import type { Metadata } from 'next';
import Link from 'next/link';
import { ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { t, type MessageKey } from '@/lib/i18n';
import { company } from '@/lib/legal/company';

export const metadata: Metadata = {
  title: t('listWithUs.title'),
  description: t('listWithUs.metaDescription'),
  alternates: { canonical: '/list-with-us' },
};

const OPERATORS = {
  benefits: ['page', 'ranking', 'badge', 'contact'],
  needs: ['tourism', 'identity', 'leaders', 'business', 'helpful'],
  steps: ['register', 'upload', 'safety', 'request'],
} as const;
const GEAR = {
  benefits: ['page', 'free'],
  needs: ['registration', 'listing', 'terms'],
  steps: ['apply', 'check', 'publish'],
} as const;
const TRUST = ['approval', 'badge', 'licence', 'reviews'] as const;

function Section({ title, keys, ordered }: { title: string; keys: readonly MessageKey[]; ordered?: boolean }) {
  const List = ordered ? 'ol' : 'ul';
  return (
    <div className="space-y-2">
      <h3 className="font-medium">{title}</h3>
      <List className={ordered ? 'list-decimal space-y-1 pl-5 text-sm' : 'list-disc space-y-1 pl-5 text-sm'}>
        {keys.map((key) => (
          <li key={key}>{t(key)}</li>
        ))}
      </List>
    </div>
  );
}

export default function ListWithUsPage() {
  const operatorKeys = (part: keyof typeof OPERATORS) =>
    OPERATORS[part].map((k) => `listWithUs.operators.${part}.${k}` as MessageKey);
  const gearKeys = (part: keyof typeof GEAR) => GEAR[part].map((k) => `listWithUs.gear.${part}.${k}` as MessageKey);

  return (
    <div className="mx-auto w-full max-w-5xl space-y-10 px-4 py-10">
      <header className="max-w-2xl space-y-3">
        <h1 className="text-3xl font-semibold tracking-tight">{t('listWithUs.title')}</h1>
        <p className="text-lg text-muted-foreground">{t('listWithUs.intro')}</p>
      </header>

      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <h2 className="text-xl font-semibold">{t('listWithUs.operators.title')}</h2>
          </CardHeader>
          <CardContent className="space-y-5">
            <Section title={t('listWithUs.benefitsTitle')} keys={operatorKeys('benefits')} />
            <Section title={t('listWithUs.needsTitle')} keys={operatorKeys('needs')} />
            <Section title={t('listWithUs.stepsTitle')} keys={operatorKeys('steps')} ordered />
            <Button asChild>
              <Link href="/operator/register">{t('listWithUs.operators.cta')}</Link>
            </Button>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <h2 className="text-xl font-semibold">{t('listWithUs.gear.title')}</h2>
          </CardHeader>
          <CardContent className="space-y-5">
            <Section title={t('listWithUs.benefitsTitle')} keys={gearKeys('benefits')} />
            <Section title={t('listWithUs.needsTitle')} keys={gearKeys('needs')} />
            <Section title={t('listWithUs.stepsTitle')} keys={gearKeys('steps')} ordered />
            <Button asChild variant="outline">
              <Link href="/partners/apply">{t('listWithUs.gear.cta')}</Link>
            </Button>
          </CardContent>
        </Card>
      </div>

      <section aria-labelledby="trust-title" className="max-w-3xl space-y-3">
        <h2 id="trust-title" className="flex items-center gap-2 text-xl font-semibold">
          <ShieldCheck className="size-5 text-primary" aria-hidden="true" />
          {t('listWithUs.trustTitle')}
        </h2>
        <ul className="list-disc space-y-1 pl-5">
          {TRUST.map((key) => (
            <li key={key}>{t(`listWithUs.trust.${key}`)}</li>
          ))}
        </ul>
        <p className="text-muted-foreground">
          {t('listWithUs.questions')}{' '}
          <a href={`mailto:${company.supportEmail}`} className="text-primary underline underline-offset-4">
            {company.supportEmail}
          </a>
          .
        </p>
      </section>
    </div>
  );
}
