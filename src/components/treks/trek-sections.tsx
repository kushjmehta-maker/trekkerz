import { Download, ExternalLink, Store } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { formatAltitude, formatKm } from '@/lib/format';
import { t, type MessageKey } from '@/lib/i18n';
import type { GearPartner } from '@/lib/data/gear';
import type { TrekStory } from '@/lib/treks/story';
import type { TrekDetail } from '@/lib/treks/types';
import { ElevationProfileChart } from './elevation-profile';
import { DayMoments } from './story/day-moments';
import { TrekMap } from './trek-map';
import type { MapPin } from './trek-map-canvas';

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
    <section id={id} aria-labelledby={`${id}-title`} className="scroll-mt-32 space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h2 id={`${id}-title`} className="text-3xl leading-tight md:text-[2.5rem]">
          {title}
        </h2>
        {action}
      </div>
      {children}
    </section>
  );
}

export function MapSection({ trek, styleUrl, story }: { trek: TrekDetail; styleUrl: string; story?: TrekStory | null }) {
  if (!trek.line && !trek.startLngLat) return null;
  const [lng, lat] = trek.startLngLat ?? [];
  const pins: MapPin[] | undefined = story?.items.map((item) => ({
    id: item.id,
    lngLat: [item.lng, item.lat],
    thumb: item.thumb,
    label: t('map.pinsLabel', { day: item.day, caption: item.caption }),
    approx: item.location === 'approx',
  }));
  return (
    <Section id="map" title={t('trekPage.mapTitle')}>
      <TrekMap name={trek.name} styleUrl={styleUrl} line={trek.line} start={trek.startLngLat} pins={pins} />
      {pins ? (
        <ul className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-muted-foreground">
          <li className="flex items-center gap-2">
            <span className="size-3.5 rounded-full border-2 border-brand bg-paper-2" aria-hidden="true" />
            {t('map.pinsLegendGps')}
          </li>
          <li className="flex items-center gap-2">
            <span className="size-3.5 rounded-full border-2 border-dashed border-brand bg-paper-2" aria-hidden="true" />
            {t('map.pinsLegendApprox')}
          </li>
        </ul>
      ) : null}
      <div className="flex flex-wrap items-start justify-between gap-3 text-sm text-muted-foreground">
        <div className="space-y-1">
          {trek.startLngLat ? (
            <p className="flex flex-wrap gap-x-4 gap-y-1">
              <span>{t('map.start', { name: trek.startPointName ?? '' })}</span>
              <span className="tabular-nums">{t('map.coordinates', { lat: lat!.toFixed(4), lng: lng!.toFixed(4) })}</span>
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
      <figure className="space-y-3 rounded-card border bg-card p-4">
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

export function Itinerary({ trek, story }: { trek: TrekDetail; story?: TrekStory | null }) {
  if (trek.days.length === 0) return null;
  return (
    <Section id="itinerary" title={t('trekPage.itineraryTitle')}>
      <ol className="border-b">
        {trek.days.map((day) => {
          const from = formatAltitude(day.startAltM);
          const to = formatAltitude(day.endAltM);
          return (
            <li key={day.dayNumber} className="grid grid-cols-[4.5rem_minmax(0,1fr)] gap-4 border-t py-6 sm:grid-cols-[6rem_minmax(0,1fr)]">
              <span className="font-display text-lg font-semibold text-brand">{t('trekPage.dayLabel', { n: day.dayNumber })}</span>
              <div className="space-y-1.5">
                <h3 className="text-xl leading-snug">{day.title}</h3>
                <p className="text-sm tabular-nums text-muted-foreground">
                  {day.distanceKm
                    ? t('trekPage.dayStats', { km: formatKm(day.distanceKm), from, to })
                    : t('trekPage.dayStatsNoDistance', { from, to })}
                </p>
                {day.description ? <p className="max-w-[65ch] pt-1">{day.description}</p> : null}
                {story ? <DayMoments items={story.items.filter((item) => item.day === day.dayNumber)} /> : null}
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
      <dl className="space-y-3 rounded-card border bg-card p-4">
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
          <div key={category} className="space-y-2 rounded-card border bg-card p-4">
            <h3 className="text-lg">{categoryLabel(category)}</h3>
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
    <div className="space-y-3 rounded-card border bg-card p-4">
      <h3 className="flex items-center gap-2 text-lg">
        <Store className="size-4 text-brand" aria-hidden="true" />
        {t('gear.partnersTitle')}
      </h3>
      {rentals.length === 0 ? <p className="text-sm text-muted-foreground">{t('gear.noRentals')}</p> : null}
      {partners.length ? (
        <ul className="divide-y">
          {[...rentals, ...online].map((partner) => (
            <li key={partner.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 first:pt-0 last:pb-0">
              <div className="min-w-0 space-y-0.5">
                <p className="text-sm font-medium">{partner.name}</p>
                <p className="flex flex-wrap gap-x-3 text-xs text-muted-foreground">
                  <span>{t(`gear.type.${partner.type}`)}</span>
                  <span>
                  {partner.distanceKm === null
                    ? t('gear.online')
                    : partner.distanceKm < 1
                      ? t('gear.atStart', { city: partner.city })
                      : t('gear.distance', {
                        city: partner.city,
                        km: formatKm(partner.distanceKm),
                        start: startName ?? t('gear.theStart'),
                      })}
                  </span>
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
