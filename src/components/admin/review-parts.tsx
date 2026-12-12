import { ElevationProfileChart } from '@/components/treks/elevation-profile';
import { TrekMap } from '@/components/treks/trek-map';
import { TierBadge } from '@/components/common/tier-badge';
import type { Tier } from '@/lib/auth/roles';
import { difficultyLabel, formatAltitude, formatDate, formatKm, formatMonths } from '@/lib/format';
import { t } from '@/lib/i18n';
import { coordsFromGeoJson, profileFromTrack, simplifyLine } from '@/lib/treks/profile';
import type { RevisionDay } from '@/lib/treks/revisions';

export function formatFieldValue(key: string, value: unknown): string {
  if (value == null || value === '') return '—';
  if (key === 'best_months' && Array.isArray(value)) return formatMonths(value as number[]);
  if (key === 'difficulty') return `${value} · ${difficultyLabel(Number(value))}`;
  if (key === 'max_altitude_m') return formatAltitude(Number(value));
  if (key === 'distance_km') return `${formatKm(Number(value))} km`;
  return String(value);
}

export function Contributor({
  author,
  date,
}: {
  author: { display_name: string; tier: Tier } | null;
  date: string;
}) {
  return (
    <p className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
      {t('review.proposedBy', { name: author?.display_name ?? '—', date: formatDate(date) })}
      {author ? <TierBadge tier={author.tier} /> : null}
    </p>
  );
}

export function ItineraryList({ days }: { days: RevisionDay[] }) {
  return (
    <ol className="space-y-2 text-sm">
      {days.map((d) => (
        <li key={d.day_number} className="rounded-md border p-2">
          <span className="font-medium">
            {t('trekPage.dayLabel', { n: d.day_number })}: {d.title}
          </span>
          <span className="block text-xs text-muted-foreground">
            {d.distance_km != null ? `${formatKm(d.distance_km)} km · ` : ''}
            {formatAltitude(d.start_alt_m)} → {formatAltitude(d.end_alt_m)}
          </span>
          {d.description ? <span className="block text-xs">{d.description}</span> : null}
        </li>
      ))}
    </ol>
  );
}

export function GpxPreview({ geojson, styleUrl, name }: { geojson: unknown; styleUrl: string; name: string }) {
  const coords = coordsFromGeoJson(geojson);
  if (coords.length < 2) return null;
  const profile = profileFromTrack(coords);
  return (
    <div className="space-y-3">
      <TrekMap name={name} styleUrl={styleUrl} line={simplifyLine(coords, 500).map((c) => [c[0], c[1]])} start={null} />
      {profile ? <ElevationProfileChart profile={profile} maxAltitudeM={null} /> : null}
    </div>
  );
}
