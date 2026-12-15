import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import { CheckCircle2, Circle } from 'lucide-react';
import { OperatorFrame, OperatorShell, type ManagedOperator } from '@/components/operator-dashboard/operator-frame';
import { OperatorProfileForm } from '@/components/operator-dashboard/operator-profile-form';
import { Card, CardContent, CardDescription, CardHeader } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { toSafety } from '@/lib/data/operators';
import { getRegions } from '@/lib/data/treks';
import { t } from '@/lib/i18n';
import { onboardingSteps, type OnboardingStep } from '@/lib/onboarding/rules';
import { disclosedCount, SAFETY_FIELDS } from '@/lib/operators/disclosure';
import { createClient } from '@/lib/supabase/server';

export const metadata: Metadata = { title: t('operator.title'), robots: { index: false } };

export default function OperatorOverviewPage({ params }: PageProps<'/operator/[operatorId]'>) {
  return (
    <OperatorShell>
      <Suspense fallback={<Skeleton className="h-96 w-full rounded-xl" />}>
        <OperatorFrame params={params} section="overview">
          {(operator) => <Overview operator={operator} />}
        </OperatorFrame>
      </Suspense>
    </OperatorShell>
  );
}

async function Overview({ operator }: { operator: ManagedOperator }) {
  const supabase = await createClient();
  const today = new Date().toISOString().slice(0, 10);
  const [details, safety, regions, upcoming, allRegions, documents] = await Promise.all([
    supabase.from('operators').select('name, description, website, licence_info, contact_email').eq('id', operator.id).single(),
    supabase
      .from('operator_safety')
      .select('trekkers_per_guide, max_batch_size, leader_certifications, carries_oxygen, carries_sat_phone, first_aid_level, insurance_included, cancellation_policy, updated_at')
      .eq('operator_id', operator.id)
      .maybeSingle(),
    supabase.from('operator_regions').select('region_id').eq('operator_id', operator.id),
    supabase
      .from('batches')
      .select('id', { count: 'exact', head: true })
      .eq('operator_id', operator.id)
      .gte('start_date', today)
      .in('status', ['open', 'full']),
    getRegions(),
    supabase.from('operator_documents').select('kind').eq('operator_id', operator.id),
  ]);
  const disclosed = disclosedCount(toSafety(safety.data));
  const base = `/operator/${operator.id}`;
  const steps = onboardingSteps({
    licenceInfo: details.data?.licence_info ?? null,
    documentKinds: (documents.data ?? []).map((d) => d.kind),
    safetyDisclosed: disclosed,
    safetyTotal: SAFETY_FIELDS.length,
    upcomingDepartures: upcoming.count ?? 0,
    verificationRequested: Boolean(operator.verification_requested_at),
    verified: operator.verified,
  });
  const stepHref: Record<OnboardingStep, string> = {
    profile: '#profile',
    documents: `${base}/verification`,
    safety: `${base}/safety`,
    departures: `${base}/batches`,
    verification: `${base}/verification`,
  };

  return (
    <div className="space-y-6">
      {operator.verified && operator.listed ? null : (
        <Card>
          <CardHeader>
            <h2 className="font-semibold">{t('gettingStarted.title')}</h2>
            <CardDescription>{t('gettingStarted.intro')}</CardDescription>
          </CardHeader>
          <CardContent>
            <ol className="space-y-2">
              {steps.map(({ step, done }) => {
                const Icon = done ? CheckCircle2 : Circle;
                return (
                  <li key={step} className="flex items-center gap-2 text-sm">
                    <Icon className={done ? 'size-4 shrink-0 text-success-foreground' : 'size-4 shrink-0 text-muted-foreground'} aria-hidden="true" />
                    <span className="sr-only">{done ? t('gettingStarted.done') : t('gettingStarted.todo')}: </span>
                    <Link href={stepHref[step]} className={done ? 'text-muted-foreground hover:underline' : 'font-medium text-primary underline-offset-4 hover:underline'}>
                      {t(`gettingStarted.steps.${step}`)}
                    </Link>
                  </li>
                );
              })}
            </ol>
          </CardContent>
        </Card>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        <Card>
          <CardHeader>
            <h2 className="font-semibold">{t('operator.nav.safety')}</h2>
            <CardDescription>{t('operator.disclosureHint')}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="text-lg font-semibold">{t('operator.disclosure', { count: disclosed, total: SAFETY_FIELDS.length })}</p>
            <Link href={`${base}/safety`} className="text-sm font-medium text-primary underline-offset-4 hover:underline">
              {t('operator.edit')}
            </Link>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <h2 className="font-semibold">{t('operator.nav.batches')}</h2>
            <CardDescription>{t('operator.batchesIntro')}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="text-lg font-semibold">{t('operator.upcomingCount', { count: upcoming.count ?? 0 })}</p>
            <Link href={`${base}/batches`} className="text-sm font-medium text-primary underline-offset-4 hover:underline">
              {t('operator.addBatch')}
            </Link>
          </CardContent>
        </Card>
      </div>
      <Card id="profile" className="scroll-mt-20">
        <CardHeader>
          <h2 className="font-semibold">{t('operator.profileTitle')}</h2>
        </CardHeader>
        <CardContent>
          <OperatorProfileForm
            mode="edit"
            operatorId={operator.id}
            regions={allRegions.map((r) => ({ id: r.id, name: r.name }))}
            initial={{
              name: details.data?.name ?? operator.name,
              description: details.data?.description ?? '',
              website: details.data?.website ?? '',
              licenceInfo: details.data?.licence_info ?? '',
              contactEmail: details.data?.contact_email ?? '',
              regionIds: (regions.data ?? []).map((r) => r.region_id),
            }}
          />
        </CardContent>
      </Card>
    </div>
  );
}
