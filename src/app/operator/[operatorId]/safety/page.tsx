import type { Metadata } from 'next';
import { Suspense } from 'react';
import { OperatorFrame, OperatorShell, type ManagedOperator } from '@/components/operator-dashboard/operator-frame';
import { SafetyForm, type SafetyFormValues } from '@/components/operator-dashboard/safety-form';
import { Card, CardContent, CardDescription, CardHeader } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { toSafety } from '@/lib/data/operators';
import { formatDate } from '@/lib/format';
import { t } from '@/lib/i18n';
import { disclosedCount, EMPTY_SAFETY, SAFETY_FIELDS, type SafetyDisclosure } from '@/lib/operators/disclosure';
import { createClient } from '@/lib/supabase/server';

export const metadata: Metadata = { title: t('operator.nav.safety'), robots: { index: false } };

export default function SafetyPage({ params }: PageProps<'/operator/[operatorId]/safety'>) {
  return (
    <OperatorShell>
      <Suspense fallback={<Skeleton className="h-96 w-full rounded-card" />}>
        <OperatorFrame params={params} section="safety">
          {(operator) => <Safety operator={operator} />}
        </OperatorFrame>
      </Suspense>
    </OperatorShell>
  );
}

function toFormValues(safety: SafetyDisclosure): SafetyFormValues {
  const tri = (v: boolean | null) => (v === null ? '' : v ? 'yes' : 'no');
  return {
    trekkersPerGuide: safety.trekkersPerGuide?.toString() ?? '',
    maxBatchSize: safety.maxBatchSize?.toString() ?? '',
    leaderCertifications: safety.leaderCertifications ?? '',
    carriesOxygen: tri(safety.carriesOxygen),
    carriesSatPhone: tri(safety.carriesSatPhone),
    firstAidLevel: safety.firstAidLevel ?? '',
    insuranceIncluded: tri(safety.insuranceIncluded),
    cancellationPolicy: safety.cancellationPolicy ?? '',
  };
}

async function Safety({ operator }: { operator: ManagedOperator }) {
  const supabase = await createClient();
  const { data } = await supabase
    .from('operator_safety')
    .select('trekkers_per_guide, max_batch_size, leader_certifications, carries_oxygen, carries_sat_phone, first_aid_level, insurance_included, cancellation_policy, updated_at')
    .eq('operator_id', operator.id)
    .maybeSingle();
  const safety = toSafety(data) ?? EMPTY_SAFETY;

  return (
    <Card>
      <CardHeader>
        <h2 className="font-semibold">{t('operatorSafety.title')}</h2>
        <CardDescription>{t('operator.safetyIntro')}</CardDescription>
        <p className="text-sm font-medium">
          {t('operator.disclosure', { count: disclosedCount(safety), total: SAFETY_FIELDS.length })}
          {safety.updatedAt ? ` · ${t('operatorSafety.updated', { date: formatDate(safety.updatedAt) })}` : null}
        </p>
      </CardHeader>
      <CardContent>
        <SafetyForm operatorId={operator.id} initial={toFormValues(safety)} />
      </CardContent>
    </Card>
  );
}
