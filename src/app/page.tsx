import Link from 'next/link';
import { Compass, HeartPulse, Map, NotebookPen, Scale } from 'lucide-react';
import { TrekCard } from '@/components/treks/trek-card';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardDescription, CardHeader } from '@/components/ui/card';
import { getTrekCards } from '@/lib/data/treks';
import { t, type MessageKey } from '@/lib/i18n';

const pillars = [
  { key: 'atlas', icon: Map, milestone: 2 },
  { key: 'compare', icon: Scale, milestone: 5 },
  { key: 'logbook', icon: NotebookPen, milestone: 4 },
  { key: 'nextTrek', icon: Compass, milestone: 7 },
] as const;

export default function HomePage() {
  return (
    <>
      <section className="border-b bg-gradient-to-b from-secondary/70 to-background">
        <div className="mx-auto w-full max-w-6xl px-4 py-14 sm:py-20">
          <h1 className="max-w-2xl text-3xl font-bold tracking-tight sm:text-5xl">{t('home.heroTitle')}</h1>
          <p className="mt-4 max-w-2xl text-lg text-muted-foreground">{t('home.heroBody')}</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button asChild size="lg">
              <a href="#treks">{t('home.ctaBrowse')}</a>
            </Button>
            <Button asChild size="lg" variant="outline">
              <Link href="/login">{t('home.ctaSignIn')}</Link>
            </Button>
          </div>
        </div>
      </section>

      <section aria-labelledby="pillars-title" className="mx-auto w-full max-w-6xl px-4 py-12">
        <h2 id="pillars-title" className="text-2xl font-semibold">
          {t('home.pillarsTitle')}
        </h2>
        <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {pillars.map(({ key, icon: Icon, milestone }) => (
            <li key={key}>
              <Card className="h-full gap-3 py-5">
                <CardHeader className="gap-2 px-5">
                  <div className="flex items-center justify-between">
                    <Icon className="size-5 text-primary" aria-hidden="true" />
                    <Badge variant="secondary">{t('home.comingIn', { n: milestone })}</Badge>
                  </div>
                  <h3 className="font-semibold">{t(`home.pillars.${key}.title` as MessageKey)}</h3>
                  <CardDescription>{t(`home.pillars.${key}.body` as MessageKey)}</CardDescription>
                </CardHeader>
              </Card>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="treks-title" id="treks" className="mx-auto w-full max-w-6xl scroll-mt-20 px-4 py-4">
        <h2 id="treks-title" className="text-2xl font-semibold">
          {t('home.treksTitle')}
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">{t('home.treksBody')}</p>
        <Alert variant="warning" role="note" className="mt-4">
          <AlertDescription>{t('sample.banner')}</AlertDescription>
        </Alert>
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
  const treks = await getTrekCards();
  return (
    <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {treks.map((trek) => (
        <li key={trek.id}>
          <TrekCard trek={trek} />
        </li>
      ))}
    </ul>
  );
}
