import Link from 'next/link';
import { Award, BadgeCheck, CalendarDays, Clock, FileCheck2, Map, MessageCircleQuestion, Mountain, PenLine, Route, Sun } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { formatAltitude, formatDateRange } from '@/lib/format';
import { t, type MessageKey } from '@/lib/i18n';
import type { BadgeId } from '@/lib/logbook/badges';
import { daysBetween, type LogbookEntry, type LogbookStats, type VerificationStatus } from '@/lib/logbook/stats';

const STATUS_VARIANT: Record<VerificationStatus, 'success' | 'secondary' | 'warning' | 'outline'> = {
  verified: 'success',
  pending: 'warning',
  self: 'secondary',
  rejected: 'outline',
};

export function StatusBadge({ status }: { status: VerificationStatus }) {
  return (
    <Badge variant={STATUS_VARIANT[status]}>
      {status === 'verified' ? <BadgeCheck aria-hidden="true" /> : null}
      {t(`logbook.status.${status}`)}
    </Badge>
  );
}

export function StatsGrid({ stats }: { stats: LogbookStats }) {
  const items = [
    { label: t('logbook.stats.treks'), value: String(stats.treks), icon: Route },
    { label: t('logbook.stats.verified'), value: String(stats.verifiedTreks), icon: BadgeCheck },
    { label: t('logbook.stats.days'), value: String(stats.daysOnTrail), icon: CalendarDays },
    { label: t('logbook.stats.highest'), value: formatAltitude(stats.highestAltitudeM), icon: Mountain },
  ];
  return (
    <div className="space-y-3">
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {items.map(({ label, value, icon: Icon }) => (
          <div key={label} className="rounded-lg border p-3">
            <dt className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <Icon className="size-3.5" aria-hidden="true" />
              {label}
            </dt>
            <dd className="mt-1 text-xl font-semibold tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
      <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
        <Map className="size-4" aria-hidden="true" />
        <span>
          {t('logbook.stats.regions')}: {stats.regions.length ? stats.regions.join(', ') : t('logbook.noRegions')}
        </span>
      </p>
    </div>
  );
}

const BADGE_ICONS: Record<BadgeId, typeof Award> = {
  pathfinder: Route,
  trail_editor: PenLine,
  cartographer: Map,
  helpful_guide: MessageCircleQuestion,
  trail_reporter: Sun,
  verified_three: BadgeCheck,
  course_certified: FileCheck2,
};

export function BadgeList({ badges }: { badges: readonly BadgeId[] }) {
  if (badges.length === 0) return <p className="text-sm text-muted-foreground">{t('publicProfile.noBadges')}</p>;
  return (
    <ul className="grid gap-3 sm:grid-cols-2">
      {badges.map((id) => {
        const Icon = BADGE_ICONS[id];
        return (
          <li key={id} className="flex items-start gap-3 rounded-lg border p-3">
            <span className="rounded-full bg-primary/10 p-2 text-primary">
              <Icon className="size-4" aria-hidden="true" />
            </span>
            <span>
              <span className="block text-sm font-medium">{t(`badges.${id}.name` as MessageKey)}</span>
              <span className="block text-sm text-muted-foreground">{t(`badges.${id}.description` as MessageKey)}</span>
            </span>
          </li>
        );
      })}
    </ul>
  );
}

/** One logbook row. `actions` holds owner-only controls on the logbook page. */
export function EntryItem({ entry, actions }: { entry: LogbookEntry; actions?: React.ReactNode }) {
  const days = daysBetween(entry.startDate, entry.endDate);
  return (
    <li className="space-y-2 py-4 first:pt-0 last:pb-0">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="font-medium">
            {entry.trekSlug ? (
              <Link href={`/treks/${entry.trekSlug}`} className="text-primary underline-offset-4 hover:underline">
                {entry.name}
              </Link>
            ) : (
              entry.name
            )}
          </h3>
          <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
            {entry.regionName ? <span>{entry.regionName}</span> : null}
            <span className="flex items-center gap-1">
              <CalendarDays className="size-3.5" aria-hidden="true" />
              {formatDateRange(entry.startDate, entry.endDate)}
            </span>
            <span className="flex items-center gap-1">
              <Clock className="size-3.5" aria-hidden="true" />
              {t('trek.days', { count: days })}
            </span>
            {entry.maxAltitudeM != null ? (
              <span className="flex items-center gap-1">
                <Mountain className="size-3.5" aria-hidden="true" />
                {formatAltitude(entry.maxAltitudeM)}
              </span>
            ) : null}
          </p>
        </div>
        <StatusBadge status={entry.status} />
      </div>
      {actions}
    </li>
  );
}
