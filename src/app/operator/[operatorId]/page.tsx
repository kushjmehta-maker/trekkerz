import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import { CheckCircle2, Circle } from 'lucide-react';
import { BookingMethodForm } from '@/components/operator-dashboard/booking-method-form';
import { OperatorFrame, OperatorShell, type ManagedOperator } from '@/components/operator-dashboard/operator-frame';
import { OperatorProfileForm } from '@/components/operator-dashboard/operator-profile-form';
import { Card, CardContent, CardDescription, CardHeader } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { bookingMethodOptions } from '@/lib/booking/cta';
import { toSafety } from '@/lib/data/operators';
import { getRegions } from '@/lib/data/treks';
import { t } from '@/lib/i18n';
import { OPERATOR_TERMS_VERSION } from '@/lib/legal/operator-terms-version.mts';
import { onboardingSteps, type OnboardingStep } from '@/lib/onboarding/rules';
import { onlineBookingEnabled } from '@/lib/payments/config';
import { disclosedCount, SAFETY_FIELDS } from '@/lib/operators/disclosure';
import { createClient } from '@/lib/supabase/server';

export const metadata: Metadata = { title: t('operator.title'), robots: { index: false } };

export default function OperatorOverviewPage({ params }: PageProps<'/operator/[operatorId]'>) {
  return (
    <OperatorShell>
      <Suspense fallback={<Skeleton className="h-96 w-full rounded-card" />}>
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
  const [details, safety, regions, upcoming, allRegions, documents, clicks] = await Promise.all([
    supabase
      .from('operators')
      .select(
        'name, description, website, licence_info, contact_email, legal_name, business_address, contact_phone, terms_accepted_at, terms_version, booking_method, booking_url',
      )
      .eq('id', operator.id)
      .single(),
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
    supabase.rpc('operator_click_counts', { p_operator_id: operator.id, p_days: 30 }),
  ]);
  const d = details.data;
  const bookingMethod = d?.booking_method ?? 'contact';
  const clickCounts = clicks.data as { days: number; clicks: number; visitors: number; total: number } | null;
  const disclosed = disclosedCount(toSafety(safety.data));
  const base = `/operator/${operator.id}`;
  const steps = onboardingSteps({
    licenceInfo: d?.licence_info ?? null,
    businessDetails: Boolean(d?.legal_name && d.business_address && d.contact_phone),
    termsAccepted: d?.terms_version === OPERATOR_TERMS_VERSION,
    documentKinds: (documents.data ?? []).map((d) => d.kind),
    safetyDisclosed: disclosed,
    safetyTotal: SAFETY_FIELDS.length,
    upcomingDepartures: upcoming.count ?? 0,
    verificationRequested: Boolean(operator.verification_requested_at),
    verified: operator.verified,
  });
  const stepHref: Record<OnboardingStep, string> = {
    profile: '#profile',
    terms: '#profile',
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
      <Card id="booking" className="scroll-mt-20">
        <CardHeader>
          <h2 className="font-semibold">{t('bookingMethod.title')}</h2>
          <CardDescription>{t('bookingMethod.intro')}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {bookingMethod === 'website' && clickCounts ? (
            <div className="space-y-1 rounded-lg bg-muted/60 p-3 text-sm">
              <p className="font-medium">{t('bookingMethod.clicksTitle')}</p>
              <p>
                {t('bookingMethod.clicks', { clicks: clickCounts.clicks, visitors: clickCounts.visitors, days: clickCounts.days })} ·{' '}
                {t('bookingMethod.clicksTotal', { total: clickCounts.total })}
              </p>
              <p className="text-muted-foreground">{t('bookingMethod.clicksNote')}</p>
            </div>
          ) : null}
          <BookingMethodForm
            operatorId={operator.id}
            options={bookingMethodOptions(onlineBookingEnabled(), bookingMethod)}
            initial={{ bookingMethod, bookingUrl: d?.booking_url ?? '' }}
          />
        </CardContent>
      </Card>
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
              name: d?.name ?? operator.name,
              description: d?.description ?? '',
              website: d?.website ?? '',
              licenceInfo: d?.licence_info ?? '',
              contactEmail: d?.contact_email ?? '',
              legalName: d?.legal_name ?? '',
              businessAddress: d?.business_address ?? '',
              contactPhone: d?.contact_phone ?? '',
              regionIds: (regions.data ?? []).map((r) => r.region_id),
            }}
            terms={d?.terms_accepted_at && d.terms_version ? { acceptedAt: d.terms_accepted_at, version: d.terms_version } : null}
          />
        </CardContent>
      </Card>
    </div>
  );
}
