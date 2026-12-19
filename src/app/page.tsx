import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { SampleBanner } from '@/components/common/sample-banner';
import { Photo } from '@/components/common/photo';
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
      <section className="wrap grid items-center gap-x-(--gap-columns) gap-y-10 py-10 md:min-h-[calc(100svh-4rem)] md:grid-cols-12 md:py-12">
        <div className="md:col-span-6 lg:col-span-5">
          <h1 className="max-w-[14ch] text-display-s leading-[1.04] lg:text-display">{t('home.heroTitle')}</h1>
          <p className="lead mt-6 text-ink-2">{t('home.heroBody')}</p>
          <div className="mt-9 flex flex-wrap gap-3">
            <Button asChild size="lg">
              <Link href="/treks">{t('home.ctaBrowse')}</Link>
            </Button>
            <Button asChild size="lg" variant="outline">
              <Link href="/next-trek">{t('nextTrek.cta')}</Link>
            </Button>
          </div>
        </div>
        <Photo
          photo="peak"
          slot="home-hero"
          priority
          position="50% 30%"
          sizes="(min-width: 64rem) 55vw, (min-width: 48rem) 50vw, 100vw"
          className="aspect-[4/3] rounded-card md:col-span-6 md:aspect-[4/5] md:max-h-[680px] lg:col-span-7 lg:aspect-auto lg:h-[min(72svh,720px)]"
        />
      </section>

      <section aria-labelledby="pillars-title" className="wrap grid gap-x-(--gap-columns) gap-y-10 pt-(--section-gap-s) md:grid-cols-12">
        <div className="md:col-span-5">
          <h2 id="pillars-title" className="max-w-[16ch] text-section leading-[1.08]">
            {t('home.pillarsTitle')}
          </h2>
          <Photo photo="trail" slot="home-trail" sizes="40vw" position="35% 50%" className="mt-10 hidden aspect-[4/5] rounded-card md:block" />
        </div>
        <ul className="divide-y divide-rule border-y border-rule md:col-span-7 md:self-end">
          {pillars.map(({ key, href }) => (
            <li key={key} className="group relative py-8 md:py-10">
              <h3 className="flex items-baseline justify-between gap-6 text-title">
                <Link href={href} className="outline-none after:absolute after:inset-0 group-hover:underline group-hover:decoration-1 group-hover:underline-offset-[0.2em]">
                  {t(`home.pillars.${key}.title` as MessageKey)}
                </Link>
                <ArrowRight
                  className="size-5 shrink-0 translate-y-0.5 text-brand transition-transform duration-200 ease-out group-hover:translate-x-1"
                  aria-hidden="true"
                />
              </h3>
              <p className="mt-3 max-w-[52ch] text-ink-2">{t(`home.pillars.${key}.body` as MessageKey)}</p>
              <span className="pointer-events-none absolute inset-0 rounded-sm group-has-[a:focus-visible]:outline-2 group-has-[a:focus-visible]:outline-focus" aria-hidden="true" />
            </li>
          ))}
        </ul>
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
          <div className="grid overflow-hidden rounded-card bg-paper-2 md:grid-cols-12">
            <Photo
              photo="camp"
              slot="home-camp"
              sizes="(min-width: 48rem) 40vw, 100vw"
              position="45% 55%"
              className="aspect-[3/2] md:col-span-5 md:aspect-auto md:min-h-[420px]"
            />
            <div className="flex flex-col justify-center px-6 py-12 md:col-span-7 md:px-14 md:py-16">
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
      <ul className="mt-10 grid grid-cols-[repeat(auto-fill,minmax(min(100%,18rem),1fr))] gap-(--gap-columns)">
        {shown.map((trek) => (
          <li key={trek.id}>
            <TrekCard trek={trek} />
          </li>
        ))}
      </ul>
      <Button asChild variant="outline" className="mt-10">
        <Link href="/treks">{t('home.seeAll', { count: treks.length })}</Link>
      </Button>
    </>
  );
}




