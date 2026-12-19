import type { Metadata } from 'next';
import Link from 'next/link';
import { Compass, HeartPulse, Map, NotebookPen, Scale } from 'lucide-react';
import { SampleBanner } from '@/components/common/sample-banner';
import { TrekCard } from '@/components/treks/trek-card';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardDescription, CardHeader } from '@/components/ui/card';
import { getTrekSummaries } from '@/lib/data/treks';
import { t, type MessageKey } from '@/lib/i18n';

const pillars = [
  { key: 'atlas', icon: Map, milestone: 2, href: '/treks' },
  { key: 'compare', icon: Scale, milestone: 5, href: '/operators' },
  { key: 'logbook', icon: NotebookPen, milestone: 4, href: '/account/logbook' },
  { key: 'nextTrek', icon: Compass, milestone: 7, href: '/next-trek' },
] as const;

const HOME_TREK_COUNT = 6;

// The home page is also reachable at /index (redirected in next.config.ts); one canonical URL.
export const metadata: Metadata = { alternates: { canonical: '/' } };

export default function HomePage() {
  return (
    <>
      <section className="border-b bg-gradient-to-b from-secondary/70 to-background">
        <div className="mx-auto w-full max-w-6xl px-4 py-14 sm:py-20">
          <h1 className="max-w-2xl text-3xl font-bold tracking-tight sm:text-5xl">{t('home.heroTitle')}</h1>
          <p className="mt-4 max-w-2xl text-lg text-muted-foreground">{t('home.heroBody')}</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button asChild size="lg">
              <Link href="/treks">{t('home.ctaBrowse')}</Link>
            </Button>
            <Button asChild size="lg" variant="outline">
              <Link href="/next-trek">{t('nextTrek.cta')}</Link>
            </Button>
          </div>
        </div>
      </section>

      <section aria-labelledby="pillars-title" className="mx-auto w-full max-w-6xl px-4 py-12">
        <h2 id="pillars-title" className="text-2xl font-semibold">
          {t('home.pillarsTitle')}
        </h2>
        <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {pillars.map(({ key, icon: Icon, milestone, href }) => (
            <li key={key}>
              <Card className="relative h-full gap-3 py-5 has-[a:focus-visible]:ring-[3px] has-[a:focus-visible]:ring-ring/50">
                <CardHeader className="gap-2 px-5">
                  <div className="flex items-center justify-between">
                    <Icon className="size-5 text-primary" aria-hidden="true" />
                    {href ? (
                      <Badge variant="success">{t('home.available')}</Badge>
                    ) : (
                      <Badge variant="secondary">{t('home.comingIn', { n: milestone })}</Badge>
                    )}
                  </div>
                  <h3 className="font-semibold">
                    {href ? (
                      <Link href={href} className="outline-none after:absolute after:inset-0 after:rounded-xl hover:underline">
                        {t(`home.pillars.${key}.title` as MessageKey)}
                      </Link>
                    ) : (
                      t(`home.pillars.${key}.title` as MessageKey)
                    )}
                  </h3>
                  <CardDescription>{t(`home.pillars.${key}.body` as MessageKey)}</CardDescription>
                </CardHeader>
              </Card>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="treks-title" className="mx-auto w-full max-w-6xl px-4 py-4">
        <h2 id="treks-title" className="text-2xl font-semibold">
          {t('home.treksTitle')}
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">{t('home.treksBody')}</p>
        <TrekGrid />
      </section>

      <section aria-labelledby="safety-title" className="mx-auto w-full max-w-6xl px-4 py-12">
        <Alert role="note">
          <HeartPulse aria-hidden="true" />
          <AlertTitle id="safety-title" className="font-semibold">
            {t('home.safetyTitle')}
          </AlertTitle>
          <AlertDescription>{t('home.safetyBody')}</AlertDescription>
        </Alert>
      </section>
    </>
  );
}

async function TrekGrid() {
  const treks = await getTrekSummaries();
  const shown = treks.slice(0, HOME_TREK_COUNT);
  return (
    <>
      {shown.some((trek) => trek.isSample) ? <SampleBanner className="mt-4" /> : null}
      <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {shown.map((trek) => (
          <li key={trek.id}>
            <TrekCard trek={trek} />
          </li>
        ))}
      </ul>
      <Button asChild variant="outline" className="mt-6">
        <Link href="/treks">{t('home.seeAll', { count: treks.length })}</Link>
      </Button>
    </>
  );
}
