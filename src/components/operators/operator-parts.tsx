import Link from 'next/link';
import { BadgeCheck, CalendarDays, ExternalLink, Megaphone, ShieldQuestion, Star } from 'lucide-react';
import { ReportButton } from '@/components/common/report-button';
import { TierBadge } from '@/components/common/tier-badge';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { departureCta, operatorBookingHref, type BookingMethod } from '@/lib/booking/cta';
import type { OperatorReview, PublicBatch } from '@/lib/data/operators';
import { formatDate, formatDateRange } from '@/lib/format';
import { t } from '@/lib/i18n';
import { formatMoney } from '@/lib/money';
import { SAFETY_FIELDS, type SafetyDisclosure } from '@/lib/operators/disclosure';
import { isDisclosed, ratingSummary, safetyValue } from '@/lib/operators/format';
import { cn } from 'cn';

export function OperatorStatusBadges({ verified, sponsored }: { verified: boolean; sponsored: boolean }) {
  return (
    <span className="inline-flex flex-wrap gap-1.5">
      {verified ? (
        <Badge variant="success" title={t('operatorsPage.verifiedHelp')}>
          <BadgeCheck aria-hidden="true" />
          {t('operatorsPage.verified')}
        </Badge>
      ) : (
        <Badge variant="secondary" title={t('operatorsPage.unverifiedHelp')}>
          <ShieldQuestion aria-hidden="true" />
          {t('operatorsPage.unverified')}
        </Badge>
      )}
      {sponsored ? (
        <Badge variant="outline" title={t('operatorsPage.sponsoredHelp')}>
          <Megaphone aria-hidden="true" />
          {t('operatorsPage.sponsored')}
        </Badge>
      ) : null}
    </span>
  );
}

export function RatingLine({ avg, count, className }: { avg: number | null; count: number; className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-1 text-sm', className)}>
      <Star className={cn('size-4', avg !== null ? 'fill-amber-400 text-amber-500' : 'text-muted-foreground')} aria-hidden="true" />
      {ratingSummary(avg, count)}
    </span>
  );
}

/** Every safety field, always shown. Missing answers read "Not disclosed". */
export function SafetyList({ safety }: { safety: SafetyDisclosure | null }) {
  return (
    <dl className="divide-y rounded-card border bg-card">
      {SAFETY_FIELDS.map((field) => (
        <div key={field} className="grid gap-1 px-5 py-4 sm:grid-cols-[14rem_minmax(0,1fr)] sm:gap-6">
          <dt className="text-sm font-medium">{t(`operatorSafety.fields.${field}`)}</dt>
          <dd className={cn('text-sm whitespace-pre-line', !isDisclosed(safety, field) && 'text-muted-foreground')}>
            {safetyValue(safety, field)}
          </dd>
        </div>
      ))}
    </dl>
  );
}

export function BatchList({
  batches,
  operatorId,
  operatorName,
  verified,
  bookingMethod,
  onlineBooking,
  contactHref,
  showTrek = true,
}: {
  batches: PublicBatch[];
  operatorId: string;
  operatorName: string;
  verified: boolean;
  bookingMethod: BookingMethod;
  onlineBooking: boolean;
  /** Where "Contact operator" leads: the operator page's how-to-book section. */
  contactHref: string;
  showTrek?: boolean;
}) {
  if (batches.length === 0) return <p className="text-sm text-muted-foreground">{t('operatorsPage.noBatches')}</p>;
  return (
    <ul className="divide-y rounded-card border bg-card">
      {batches.map((batch) => {
        const open = batch.status === 'open' && batch.seatsLeft > 0;
        const cta = departureCta({ open, verified, onlineBooking, method: bookingMethod });
        const labelVars = { trek: batch.trekName, operator: operatorName, date: formatDate(batch.startDate) };
        // Operators booked on their own website keep availability there; Trekkerz only counts its own bookings.
        const availability = !open
          ? t('operatorsPage.full')
          : bookingMethod === 'website'
            ? t('operatorsPage.availabilityOnSite')
            : t('operatorsPage.seatsLeft', { count: batch.seatsLeft });
        return (
          <li key={batch.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
            <div className="space-y-1">
              {showTrek ? (
                <Link href={`/treks/${batch.trekSlug}`} className="font-medium text-primary underline-offset-4 hover:underline">
                  {batch.trekName}
                </Link>
              ) : null}
              <p className="flex items-center gap-1.5 text-sm">
                <CalendarDays className="size-3.5 text-muted-foreground" aria-hidden="true" />
                {formatDateRange(batch.startDate, batch.endDate)}
              </p>
              <p className="flex flex-wrap gap-x-3 text-sm text-muted-foreground">
                <span className="tabular-nums">
                  {formatMoney(batch.price.amountMinor, batch.price.currency)} {t('operatorsPage.perPerson')}
                </span>
                <span>{availability}</span>
              </p>
            </div>
            {cta === 'website' ? (
              <Button asChild size="sm">
                <a
                  href={operatorBookingHref(operatorId, batch.id)}
                  target="_blank"
                  rel="nofollow noopener"
                  aria-label={t('operatorsPage.websiteLabel', labelVars)}
                >
                  {t('operatorsPage.bookOnWebsite')}
                  <ExternalLink aria-hidden="true" />
                </a>
              </Button>
            ) : cta === 'book' ? (
              <Button asChild size="sm">
                <Link href={`/book/${batch.id}`} aria-label={t('operatorsPage.bookLabel', labelVars)}>
                  {t('operatorsPage.book')}
                </Link>
              </Button>
            ) : cta === 'contact' ? (
              <Button asChild size="sm" variant="outline">
                <Link href={contactHref} aria-label={t('operatorsPage.contactLabel', labelVars)}>
                  {t('operatorsPage.contact')}
                </Link>
              </Button>
            ) : cta === 'soon' ? (
              <span className="text-xs text-muted-foreground">{t('operatorsPage.bookingSoon')}</span>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}

export function ReviewList({ reviews }: { reviews: OperatorReview[] }) {
  if (reviews.length === 0) return <p className="text-sm text-muted-foreground">{t('operatorsPage.noReviews')}</p>;
  return (
    <ul className="space-y-4">
      {reviews.map((review) => (
        <li key={review.id} className="space-y-3 rounded-card border bg-card p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span role="img" className="inline-flex items-center gap-1 font-medium" aria-label={t('reviewForm.stars', { n: review.ratingOverall })}>
              {Array.from({ length: 5 }, (_, i) => (
                <Star
                  key={i}
                  className={cn('size-4', i < review.ratingOverall ? 'fill-amber-400 text-amber-500' : 'text-muted-foreground/40')}
                  aria-hidden="true"
                />
              ))}
            </span>
            <Badge variant={review.isVerified ? 'success' : 'secondary'}>
              {review.isVerified ? <BadgeCheck aria-hidden="true" /> : null}
              {review.isVerified ? t('operatorsPage.reviewVerified') : t('operatorsPage.reviewSelf')}
            </Badge>
          </div>
          <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground">
            {review.author ? (
              <>
                <Link href={`/u/${review.author.handle}`} className="font-medium text-foreground hover:underline">
                  {review.author.displayName}
                </Link>
                <TierBadge tier={review.author.tier} />
              </>
            ) : null}
            {review.trek ? (
              <Link href={`/treks/${review.trek.slug}`} className="hover:underline">
                {review.trek.name}
              </Link>
            ) : null}
            {review.trekkedOn ? <span>{t('operatorsPage.trekkedOn', { date: formatDate(review.trekkedOn) })}</span> : null}
          </p>
          {review.ratingSafety || review.ratingGuides || review.ratingFood ? (
            <p className="flex flex-wrap gap-x-4 text-sm tabular-nums">
              {[
                review.ratingSafety ? `${t('operatorsPage.ratingSafety')} ${review.ratingSafety}/5` : null,
                review.ratingGuides ? `${t('operatorsPage.ratingGuides')} ${review.ratingGuides}/5` : null,
                review.ratingFood ? `${t('operatorsPage.ratingFood')} ${review.ratingFood}/5` : null,
              ]
                .filter(Boolean)
                .map((rating) => (
                  <span key={rating}>{rating}</span>
                ))}
            </p>
          ) : null}
          {review.body ? <p className="max-w-[65ch] whitespace-pre-line">{review.body}</p> : null}
          <div className="flex justify-end">
            <ReportButton entityType="review" entityId={review.id} />
          </div>
        </li>
      ))}
    </ul>
  );
}
