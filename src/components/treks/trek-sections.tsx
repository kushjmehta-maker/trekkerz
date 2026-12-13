import { Download, ExternalLink, Store } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { formatAltitude, formatKm } from '@/lib/format';
import { t, type MessageKey } from '@/lib/i18n';
import type { GearPartner } from '@/lib/data/gear';
import type { TrekDetail } from '@/lib/treks/types';
import { ElevationProfileChart } from './elevation-profile';
import { TrekMap } from './trek-map';

export function Section({
  id,
  title,
  children,
  action,
}: {
  id: string;
  title: string;
  children: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="scroll-mt-20 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id={`${id}-title`} className="text-xl font-semibold">
          {title}
        </h2>
        {action}
      </div>
      {children}
    </section>
  );
}

export function MapSection({ trek, styleUrl }: { trek: TrekDetail; styleUrl: string }) {
  if (!trek.line && !trek.startLngLat) return null;
  const [lng, lat] = trek.startLngLat ?? [];
  return (
    <Section id="map" title={t('trekPage.mapTitle')}>
      <TrekMap name={trek.name} styleUrl={styleUrl} line={trek.line} start={trek.startLngLat} />
      <div className="flex flex-wrap items-start justify-between gap-3 text-sm text-muted-foreground">
        <div className="space-y-1">
          {trek.startLngLat ? (
            <p>
              {t('map.start', { name: trek.startPointName ?? '' })} ·{' '}
              {t('map.coordinates', { lat: lat!.toFixed(4), lng: lng!.toFixed(4) })} ·{' '}
              <a
                href={`https://www.openstreetmap.org/?mlat=${lat}&mlon=${lng}#map=13/${lat}/${lng}`}
                className="inline-flex items-center gap-1 underline underline-offset-2 hover:text-foreground"
                rel="noopener noreferrer"
                target="_blank"
              >
                {t('map.openInOsm')}
                <ExternalLink className="size-3" aria-hidden="true" />
              </a>
            </p>
          ) : null}
          {trek.lineSource ? <p>{t(trek.lineSource === 'track' ? 'map.trackSource' : 'map.routeSource')}</p> : null}
        </div>
        {trek.gpxDownloadUrl ? (
          <div className="space-y-1 sm:text-right">
            <a
              href={trek.gpxDownloadUrl}
              download
              className="inline-flex items-center gap-1.5 font-medium text-primary underline-offset-4 hover:underline"
            >
              <Download className="size-4" aria-hidden="true" />
              {t('map.downloadGpx')}
            </a>
            {trek.isSample ? <p className="text-xs">{t('map.sampleGpx')}</p> : null}
          </div>
        ) : null}
      </div>
    </Section>
  );
}

export function ProfileSection({ trek }: { trek: TrekDetail }) {
  const profile = trek.profile;
  if (!profile) return null;
  const summary =
    profile.kind === 'track'
      ? t('profile.summaryTrack', {
          start: formatAltitude(profile.startEle),
          max: formatAltitude(profile.maxEle),
          ascent: formatAltitude(profile.ascentM),
          distance: formatKm(profile.distanceKm),
        })
      : t('profile.summaryDays', {
          start: formatAltitude(profile.startEle),
          maxCamp: formatAltitude(profile.maxEle),
          max: formatAltitude(trek.maxAltitudeM),
        });

  return (
    <Section id="profile" title={t('trekPage.profileTitle')}>
      <figure className="space-y-3 rounded-xl border bg-card p-4">
        <ElevationProfileChart profile={profile} maxAltitudeM={trek.maxAltitudeM} />
        <figcaption className="space-y-1 text-sm text-muted-foreground">
          <span className="block font-medium text-foreground">
            {t(profile.kind === 'track' ? 'profile.trackCaption' : 'profile.daysCaption')}
          </span>
          <span className="block">{summary}</span>
          {profile.kind === 'days' ? <span className="block">{t('profile.daysNote')}</span> : null}
        </figcaption>
      </figure>
    </Section>
  );
}

export function Itinerary({ trek }: { trek: TrekDetail }) {
  if (trek.days.length === 0) return null;
  return (
    <Section id="itinerary" title={t('trekPage.itineraryTitle')}>
      <ol className="space-y-3">
        {trek.days.map((day) => {
          const from = formatAltitude(day.startAltM);
          const to = formatAltitude(day.endAltM);
          return (
            <li key={day.dayNumber} className="grid grid-cols-[3.5rem_1fr] gap-3 rounded-xl border bg-card p-4">
              <span className="text-sm font-semibold text-primary">{t('trekPage.dayLabel', { n: day.dayNumber })}</span>
              <div className="space-y-1">
                <h3 className="font-medium">{day.title}</h3>
                <p className="text-xs text-muted-foreground">
                  {day.distanceKm
                    ? t('trekPage.dayStats', { km: formatKm(day.distanceKm), from, to })
                    : t('trekPage.dayStatsNoDistance', { from, to })}
                </p>
                {day.description ? <p className="text-sm">{day.description}</p> : null}
              </div>
            </li>
          );
        })}
      </ol>
    </Section>
  );
}

export function GettingThere({ trek }: { trek: TrekDetail }) {
  const rows: Array<[string, string | null]> = [
    [t('trekPage.access'), trek.accessText],
    [t('trekPage.permits'), trek.permitsText],
    [t('trekPage.network'), trek.networkText],
  ];
  return (
    <Section id="getting-there" title={t('trekPage.gettingThereTitle')}>
      <dl className="space-y-3 rounded-xl border bg-card p-4">
        {rows.map(([label, value]) => (
          <div key={label} className="space-y-0.5">
            <dt className="text-sm font-medium">{label}</dt>
            <dd className="text-sm text-muted-foreground">{value ?? t('trekPage.notProvided')}</dd>
          </div>
        ))}
      </dl>
    </Section>
  );
}

const CATEGORY_ORDER = ['footwear', 'clothing', 'accessories', 'packs', 'technical', 'health'];

export function GearList({ trek, partners }: { trek: TrekDetail; partners: GearPartner[] }) {
  if (trek.gear.length === 0 && partners.length === 0) return null;
  const categories = [...new Set(trek.gear.map((g) => g.category))].sort(
    (a, b) => (CATEGORY_ORDER.indexOf(a) + 1 || 99) - (CATEGORY_ORDER.indexOf(b) + 1 || 99),
  );
  const categoryLabel = (c: string) =>
    CATEGORY_ORDER.includes(c) ? t(`trekPage.gearCategories.${c}` as MessageKey) : c;

  return (
    <Section id="gear" title={t('trekPage.gearTitle')}>
      <div className="grid gap-4 sm:grid-cols-2">
        {categories.map((category) => (
          <div key={category} className="space-y-2 rounded-xl border bg-card p-4">
            <h3 className="text-sm font-semibold">{categoryLabel(category)}</h3>
            <ul className="space-y-2">
              {trek.gear
                .filter((g) => g.category === category)
                .map((item) => (
                  <li key={item.name} className="space-y-0.5 text-sm">
                    <div className="flex flex-wrap items-center gap-2">
                      <span>{item.name}</span>
                      <Badge variant={item.required ? 'secondary' : 'outline'}>
                        {item.required ? t('trekPage.gearRequired') : t('trekPage.gearOptional')}
                      </Badge>
                    </div>
                    {item.note ? <p className="text-xs text-muted-foreground">{item.note}</p> : null}
                  </li>
                ))}
            </ul>
          </div>
        ))}
      </div>
      <GearPartners trekId={trek.id} partners={partners} startName={trek.startPointName} />
    </Section>
  );
}

/** Rental shops near the start and online shops. Links go through /api/out, which records the click. */
function GearPartners({ trekId, partners, startName }: { trekId: string; partners: GearPartner[]; startName: string | null }) {
  const rentals = partners.filter((p) => p.distanceKm !== null);
  const online = partners.filter((p) => p.distanceKm === null);
  return (
    <div className="space-y-3 rounded-xl border bg-card p-4">
      <h3 className="flex items-center gap-2 text-sm font-semibold">
        <Store className="size-4" aria-hidden="true" />
        {t('gear.partnersTitle')}
      </h3>
      {rentals.length === 0 ? <p className="text-sm text-muted-foreground">{t('gear.noRentals')}</p> : null}
      {partners.length ? (
        <ul className="divide-y">
          {[...rentals, ...online].map((partner) => (
            <li key={partner.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 first:pt-0 last:pb-0">
              <div className="min-w-0 space-y-0.5">
                <p className="text-sm font-medium">{partner.name}</p>
                <p className="text-xs text-muted-foreground">
                  {t(`gear.type.${partner.type}`)} ·{' '}
                  {partner.distanceKm === null
                    ? t('gear.online')
                    : partner.distanceKm < 1
                      ? t('gear.atStart', { city: partner.city })
                      : t('gear.distance', {
                        city: partner.city,
                        km: formatKm(partner.distanceKm),
                        start: startName ?? t('gear.theStart'),
                      })}
                </p>
              </div>
              <a
                href={`/api/out/${partner.id}?trek=${trekId}`}
                target="_blank"
                rel="sponsored nofollow noopener"
                className="inline-flex items-center gap-1 rounded-md border px-3 py-1.5 text-sm font-medium hover:bg-muted"
              >
                {t('gear.visit')}
                <ExternalLink className="size-3.5" aria-hidden="true" />
                <span className="sr-only">{t('gear.visitLabel', { name: partner.name })}</span>
              </a>
            </li>
          ))}
        </ul>
      ) : null}
      <p className="text-xs text-muted-foreground">{t('gear.disclosure')}</p>
    </div>
  );
}
