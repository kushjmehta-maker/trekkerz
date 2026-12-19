import type { Metadata } from 'next';
import { Suspense } from 'react';
import { Breadcrumbs } from '@/components/common/breadcrumbs';
import { OperatorProfileForm } from '@/components/operator-dashboard/operator-profile-form';
import { Skeleton } from '@/components/ui/skeleton';
import { requireUser } from '@/lib/auth/session';
import { getRegions } from '@/lib/data/treks';
import { t } from '@/lib/i18n';

export const metadata: Metadata = {
  title: t('operator.registerTitle'),
  robots: { index: false },
};

export default function RegisterOperatorPage() {
  return (
    <div className="mx-auto w-full max-w-2xl space-y-6 px-4 py-10">
      <Breadcrumbs items={[{ label: t('operator.title'), href: '/operator' }, { label: t('operator.registerTitle') }]} />
      <div className="space-y-2">
        <h1 className="text-2xl font-semibold">{t('operator.registerTitle')}</h1>
        <p className="text-muted-foreground">{t('operator.registerIntro')}</p>
      </div>
      <Suspense fallback={<Skeleton className="h-96 w-full rounded-card" />}>
        <RegisterForm />
      </Suspense>
    </div>
  );
}

async function RegisterForm() {
  const user = await requireUser('/operator/register');
  const regions = await getRegions();
  return (
    <OperatorProfileForm
      mode="register"
      regions={regions.map((r) => ({ id: r.id, name: r.name }))}
      initial={{
        name: '',
        description: '',
        website: '',
        licenceInfo: '',
        contactEmail: user.email ?? '',
        legalName: '',
        businessAddress: '',
        contactPhone: '',
        regionIds: [],
      }}
    />
  );
}
