import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { ExternalLink, PenLine } from 'lucide-react';
import { Breadcrumbs } from '@/components/common/breadcrumbs';
import { ReportButton } from '@/components/common/report-button';
import { SampleBanner } from '@/components/common/sample-banner';
import { BatchList, OperatorStatusBadges, RatingLine, ReviewList, SafetyList } from '@/components/operators/operator-parts';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { operatorBookingHref } from '@/lib/booking/cta';
import { getListedOperators, getOperatorBySlug } from '@/lib/data/operators';
import { formatDate } from '@/lib/format';
import { t } from '@/lib/i18n';
import { disclosedCount, SAFETY_FIELDS } from '@/lib/operators/disclosure';
import { onlineBookingEnabled } from '@/lib/payments/config';

export async function generateStaticParams() {
  const operators = await getListedOperators();
  return operators.length ? operators.map((o) => ({ slug: o.slug })) : [{ slug: 'none' }];
}

export async function generateMetadata({ params }: PageProps<'/operators/[slug]'>): Promise<Metadata> {
  const { slug } = await params;
  const operator = await getOperatorBySlug(slug);
  if (!operator) return { title: t('operatorsPage.notFoundTitle'), robots: { index: false } };
  const title = t('operatorsPage.metaTitle', { name: operator.name });
  const description = operator.description ?? t('operatorsPage.intro');
  return {
    title,
    description,
    alternates: { canonical: `/operators/${operator.slug}` },
    openGraph: { type: 'website', title, description, url: `/operators/${operator.slug}`, siteName: t('app.name') },
    robots: operator.isSample ? { index: false, follow: true } : undefined,
  };
}

export default function OperatorPage({ params }: PageProps<'/operators/[slug]'>) {
  return (
    <Suspense fallback={<Skeleton className="mx-auto my-10 h-96 w-full max-w-[60rem] rounded-card" />}>
      <OperatorContent params={params} />
    </Suspense>
  );
}

async function OperatorContent({ params }: { params: PageProps<'/operators/[slug]'>['params'] }) {
  const { slug } = await params;
  const operator = await getOperatorBySlug(slug);
  if (!operator) notFound();
  const onlineBooking = onlineBookingEnabled();
  const booksOnTrekkerz = operator.bookingMethod === 'trekkerz' && onlineBooking;
  const { legalName, address, phone } = operator.business;

  return (
    <div className="wrap max-w-[60rem] space-y-16 pb-8 md:space-y-20">
      <header className="space-y-6 pt-10 md:pt-16">
        <Breadcrumbs items={[{ label: t('nav.operators'), href: '/operators' }, { label: operator.name }]} />
        {operator.isSample ? <SampleBanner /> : null}
        <div className="space-y-4">
          <h1 className="max-w-[20ch] text-display-s leading-[1.05]">{operator.name}</h1>
          <OperatorStatusBadges verified={operator.verified} sponsored={operator.sponsored} />
          <RatingLine avg={operator.ratingAvg} count={operator.ratingCount} className="flex" />
        </div>
        <ReportButton entityType="operator" entityId={operator.id} />
        {operator.description ? <p className="lead whitespace-pre-line text-ink-2">{operator.description}</p> : null}
        <dl className="grid gap-x-6 gap-y-5 sm:grid-cols-3 [&>div]:space-y-1 [&>div]:border-t [&>div]:pt-3">
          <div>
            <dt className="text-muted-foreground">{t('operatorsPage.regions')}</dt>
            <dd>{operator.regions.map((r) => r.name).join(', ') || '-'}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">{t('operatorsPage.website')}</dt>
            <dd>
              {operator.website ? (
                <a
                  href={operator.website}
                  rel="nofollow noopener noreferrer"
                  target="_blank"
                  className="inline-flex items-center gap-1 text-primary underline-offset-4 hover:underline"
                >
                  {operator.website.replace(/^https?:\/\//, '')}
                  <ExternalLink className="size-3.5" aria-hidden="true" />
                </a>
              ) : (
                '-'
              )}
            </dd>
          </div>
          <div>
            <dt className="text-muted-foreground">{t('operatorsPage.licence')}</dt>
            <dd>{operator.licenceInfo ?? t('operatorsPage.licenceNone')}</dd>
          </div>
        </dl>
        <section aria-labelledby="business-heading" className="space-y-3 rounded-card bg-paper-2 p-6 text-sm">
          <h2 id="business-heading" className="text-xl">
            {t('operatorsPage.businessTitle')}
          </h2>
          {legalName || address || phone ? (
            <dl className="grid gap-3 sm:grid-cols-3">
              <div>
                <dt className="text-muted-foreground">{t('operatorsPage.legalName')}</dt>
                <dd>{legalName ?? '-'}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">{t('operatorsPage.address')}</dt>
                <dd className="whitespace-pre-line">{address ?? '-'}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">{t('operatorsPage.phone')}</dt>
                <dd>{phone ? <a href={`tel:${phone.replace(/[^+\d]/g, '')}`} className="text-primary underline-offset-4 hover:underline">{phone}</a> : '-'}</dd>
              </div>
            </dl>
          ) : (
            <p className="text-muted-foreground">{t('operatorsPage.businessMissing')}</p>
          )}
          <p className="text-muted-foreground">{t('operatorsPage.businessNote', { operator: operator.name })}</p>
        </section>
      </header>

      <section aria-labelledby="safety-heading" className="space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h2 id="safety-heading" className="text-3xl leading-tight md:text-[2.5rem]">
            {t('operatorSafety.title')}
          </h2>
          <p className="flex flex-wrap gap-x-3 text-sm text-muted-foreground">
            <span>{t('operatorsPage.disclosure', { count: disclosedCount(operator.safety), total: SAFETY_FIELDS.length })}</span>
            {operator.safety?.updatedAt ? <span>{t('operatorSafety.updated', { date: formatDate(operator.safety.updatedAt) })}</span> : null}
          </p>
        </div>
        <SafetyList safety={operator.safety} />
      </section>

      <section aria-labelledby="batches-heading" className="space-y-6">
        <h2 id="batches-heading" className="text-3xl leading-tight md:text-[2.5rem]">
          {t('operatorsPage.batchesTitle')}
        </h2>
        <BatchList
          batches={operator.batches}
          operatorId={operator.id}
          operatorName={operator.name}
          verified={operator.verified}
          bookingMethod={operator.bookingMethod}
          onlineBooking={onlineBooking}
          contactHref="#contact"
        />
      </section>

      {booksOnTrekkerz ? null : (
        <section id="contact" aria-labelledby="contact-heading" className="scroll-mt-24 space-y-4 rounded-card bg-paper-2 p-6 md:p-10">
          <h2 id="contact-heading" className="text-3xl leading-tight">
            {t('operatorsPage.howToBookTitle')}
          </h2>
          <p className="text-sm text-muted-foreground">
            {operator.bookingMethod === 'website'
              ? t('operatorsPage.howToBookWebsite', { operator: operator.name })
              : t('operatorsPage.howToBookBody', { operator: operator.name })}
          </p>
          {operator.bookingMethod === 'website' ? (
            <Button asChild>
              <a href={operatorBookingHref(operator.id)} target="_blank" rel="nofollow noopener">
                {t('operatorsPage.bookOnOperatorWebsite', { operator: operator.name })}
                <ExternalLink aria-hidden="true" />
                <span className="sr-only">{t('common.newTab')}</span>
              </a>
            </Button>
          ) : null}
          {operator.website || operator.contactEmail || phone ? (
            <dl className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,13rem),1fr))] gap-x-6 gap-y-4 text-sm [overflow-wrap:anywhere]">
              {operator.website ? (
                <div>
                  <dt className="text-muted-foreground">{t('operatorsPage.contactWebsite')}</dt>
                  <dd>
                    <a
                      href={operator.website}
                      target="_blank"
                      rel="nofollow noopener noreferrer"
                      className="inline-flex items-center gap-1 font-medium text-primary underline-offset-4 hover:underline"
                    >
                      {operator.website.replace(/^https?:\/\//, '')}
                      <ExternalLink className="size-3.5" aria-hidden="true" />
                    </a>
                  </dd>
                </div>
              ) : null}
              {operator.contactEmail ? (
                <div>
                  <dt className="text-muted-foreground">{t('operatorsPage.contactEmail')}</dt>
                  <dd>
                    <a href={`mailto:${operator.contactEmail}`} className="font-medium text-primary underline-offset-4 hover:underline">
                      {operator.contactEmail}
                    </a>
                  </dd>
                </div>
              ) : null}
              {phone ? (
                <div>
                  <dt className="text-muted-foreground">{t('operatorsPage.phone')}</dt>
                  <dd>
                    <a href={`tel:${phone.replace(/[^+\d]/g, '')}`} className="font-medium text-primary underline-offset-4 hover:underline">
                      {phone}
                    </a>
                  </dd>
                </div>
              ) : null}
            </dl>
          ) : (
            <p className="text-sm">{t('operatorsPage.noContact', { operator: operator.name })}</p>
          )}
        </section>
      )}

      <section id="reviews" aria-labelledby="reviews-heading" className="scroll-mt-24 space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h2 id="reviews-heading" className="text-3xl leading-tight md:text-[2.5rem]">
            {t('operatorsPage.reviewsTitle')}
          </h2>
          <Button asChild variant="outline" size="sm">
            <Link href={`/operators/${operator.slug}/review`}>
              <PenLine aria-hidden="true" />
              {t('operatorsPage.writeReview')}
            </Link>
          </Button>
        </div>
        <p className="text-sm text-muted-foreground">{t('operatorsPage.reviewsNote')}</p>
        <ReviewList reviews={operator.reviews} />
      </section>
    </div>
  );
}
