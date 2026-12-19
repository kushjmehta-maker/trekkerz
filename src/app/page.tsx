import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { SampleBanner } from '@/components/common/sample-banner';
import { Photo } from '@/components/common/photo';
import { RangeLayers, ridgeAltitudes } from '@/components/treks/ridge';
import { TrekCard } from '@/components/treks/trek-card';
import { Button } from '@/components/ui/button';
import { getTrekSummaries } from '@/lib/data/treks';
import { t, type MessageKey } from '@/lib/i18n';

const pillars = [
  { key: 'atlas', href: '/treks' },
  { key: 'compare', href: '/operators' },
  { key: 'logbook', href: '/account/logbook' },
  { key: 'nextTrek', href: '/next-trek' },
] as const;

const HOME_TREK_COUNT = 6;

// The home page is also reachable at /index (redirected in next.config.ts); one canonical URL.
export const metadata: Metadata = { alternates: { canonical: '/' } };

export default function HomePage() {
  return (
    <>
      <section className="relative isolate overflow-hidden bg-brand-deep">
        <Photo photo="peak" slot="home-hero" priority position="50% 28%" sizes="100vw" className="absolute inset-0 -z-10" />
        {/* Two soft shades, from below and from the left, keep the headline readable over snow. */}
        <div aria-hidden="true" className="absolute inset-0 -z-10 bg-[linear-gradient(to_top,oklch(0.22_0.04_165/0.85),oklch(0.22_0.04_165/0.4)_50%,oklch(0.22_0.04_165/0.1)_80%)]" />
        <div aria-hidden="true" className="absolute inset-0 -z-10 bg-[linear-gradient(to_right,oklch(0.22_0.04_165/0.78),oklch(0.22_0.04_165/0.5)_40%,transparent_68%)] max-md:bg-[oklch(0.22_0.04_165/0.5)]" />
        <div data-rise className="wrap flex min-h-[min(88svh,860px)] flex-col justify-end pt-32 pb-36 text-brand-ink [text-shadow:0_1px_28px_oklch(0.2_0.04_165/0.45)] md:pb-52">
          <h1 className="max-w-[15ch] text-display-s leading-[1.02] lg:text-display">{t('home.heroTitle')}</h1>
          <p className="lead mt-6 text-brand-ink/90">{t('home.heroBody')}</p>
          <div className="mt-9 flex flex-wrap gap-3 [text-shadow:none]">
            <Button asChild size="lg" className="bg-brand-ink text-brand-deep shadow-lift hover:bg-paper-2 active:bg-paper-3">
              <Link href="/treks">{t('home.ctaBrowse')}</Link>
            </Button>
            <Button asChild size="lg" variant="outline" className="border-brand-ink/50 bg-brand-ink/10 text-brand-ink backdrop-blur-sm hover:border-brand-ink/80 hover:bg-brand-ink/20 hover:text-brand-ink active:bg-brand-ink/25">
              <Link href="/next-trek">{t('nextTrek.cta')}</Link>
            </Button>
          </div>
        </div>
        <HeroRanges />
      </section>

      <section aria-labelledby="pillars-title" className="wrap grid gap-x-(--gap-columns) gap-y-12 pt-(--section-gap-s) md:grid-cols-12">
        <div className="md:col-span-5">
          <h2 id="pillars-title" className="max-w-[16ch] text-section leading-[1.08]">
            {t('home.pillarsTitle')}
          </h2>
          <Photo photo="trail" slot="home-trail" sizes="40vw" position="35% 50%" className="mt-10 hidden aspect-[4/5] rounded-big shadow-card md:block" />
        </div>
        {/* The four features as waypoints on one trail: a dashed path joins the markers. */}
        <ol className="relative md:col-span-6 md:col-start-7 md:self-center">
          <span aria-hidden="true" className="absolute top-3 bottom-3 left-[0.6875rem] border-l-2 border-dashed border-sage" />
          {pillars.map(({ key, href }, i) => (
            <li key={key} className="group relative pb-10 pl-14 last:pb-0">
              <span
                aria-hidden="true"
                className="absolute top-1 left-0 grid size-6 place-items-center rounded-full bg-paper ring-2 ring-brand transition-[background-color,box-shadow] duration-300 group-hover:bg-brand group-hover:ring-4 group-hover:ring-sage"
              >
                <span className="size-2 rounded-full bg-brand group-hover:bg-brand-ink" />
              </span>
              <p aria-hidden="true" className="text-xs font-medium tracking-[0.08em] text-quiet uppercase tabular-nums">
                {String(i + 1).padStart(2, '0')}
              </p>
              <h3 className="mt-1 flex items-baseline gap-3 text-title">
                <Link href={href} className="outline-none after:absolute after:inset-0 group-hover:underline group-hover:decoration-1 group-hover:underline-offset-[0.2em]">
                  {t(`home.pillars.${key}.title` as MessageKey)}
                </Link>
                <ArrowRight
                  className="size-5 shrink-0 translate-y-0.5 text-brand opacity-0 transition-[opacity,translate] duration-300 ease-out group-hover:translate-x-1 group-hover:opacity-100"
                  aria-hidden="true"
                />
              </h3>
              <p className="mt-2 max-w-[46ch] text-ink-2">{t(`home.pillars.${key}.body` as MessageKey)}</p>
              <span className="pointer-events-none absolute -inset-2 rounded-soft group-has-[a:focus-visible]:outline-2 group-has-[a:focus-visible]:outline-focus" aria-hidden="true" />
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="treks-title" className="wrap pt-(--section-gap)">
        <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-4">
          <div>
            <h2 id="treks-title" className="text-section leading-[1.08]">
              {t('home.treksTitle')}
            </h2>
            <p className="mt-3 text-lg text-ink-2">{t('home.treksBody')}</p>
          </div>
        </div>
        <TrekGrid />
      </section>

      <section aria-labelledby="safety-title" className="pt-(--section-gap)">
        <div className="wrap">
          <div className="grid gap-3 overflow-hidden rounded-big bg-paper-2 p-3 md:grid-cols-12">
            <Photo
              photo="camp"
              slot="home-camp"
              sizes="(min-width: 48rem) 40vw, 100vw"
              position="45% 55%"
              className="aspect-[3/2] rounded-card md:col-span-5 md:aspect-auto md:min-h-[420px]"
            />
            <div className="flex flex-col justify-center px-4 py-10 md:col-span-7 md:px-12 md:py-16">
              <h2 id="safety-title" className="text-section leading-[1.08]">
                {t('home.safetyTitle')}
              </h2>
              <p className="lead mt-5 max-w-[46ch] text-ink-2">{t('home.safetyBody')}</p>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}

async function TrekGrid() {
  const treks = await getTrekSummaries();
  const shown = treks.slice(0, HOME_TREK_COUNT);
  return (
    <>
      {shown.some((trek) => trek.isSample) ? <SampleBanner className="mt-8" /> : null}
      {/* 3x3 on wide screens: the first trek takes a 2x2 block, five more fill around it. */}
      <ul className="mt-10 grid gap-(--gap-columns) md:grid-cols-2 lg:grid-cols-3">
        {shown.map((trek, i) => (
          <li key={trek.id} className={i === 0 ? 'md:col-span-2 lg:row-span-2' : i === shown.length - 1 ? 'md:col-span-2 lg:col-span-1' : undefined}>
            <TrekCard trek={trek} featured={i === 0} />
          </li>
        ))}
      </ul>
      <Button asChild variant="outline" className="mt-10">
        <Link href="/treks">{t('home.seeAll', { count: treks.length })}</Link>
      </Button>
    </>
  );
}

/** Back to front: the three highest treks, each layer lower so the range steps down to the page. */
async function HeroRanges() {
  const treks = await getTrekSummaries();
  const ridges = [...treks]
    .sort((a, b) => (b.maxAltitudeM ?? 0) - (a.maxAltitudeM ?? 0))
    .map((trek) => ridgeAltitudes(trek.ridge, trek.maxAltitudeM))
    .filter((alts): alts is number[] => alts !== null);
  const fallback = [3200, 3900, 4400, 3700, 3300, 4100, 3500];
  const pick = (i: number) => [...(ridges[i] ?? fallback), ...(ridges[i + 3] ?? ridges[i] ?? fallback)];
  const layers = [pick(0), pick(1), pick(2)].map((alts, i) => alts.map((a) => a * [1, 0.86, 0.68][i]));
  return <RangeLayers layers={layers} className="absolute inset-x-0 -bottom-px h-[110px] md:h-[200px]" />;
}
