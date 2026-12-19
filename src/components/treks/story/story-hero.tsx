import { ArrowDown } from 'lucide-react';
import { formatAltitude } from '@/lib/format';
import { t } from '@/lib/i18n';
import type { TrekStory } from '@/lib/treks/story';
import type { TrekDetail } from '@/lib/treks/types';
import { StoryHeroMedia } from './story-hero-media';

/** Full-bleed opening for treks with their own footage: the place first, then the facts. */
export function StoryHero({ trek, story }: { trek: TrekDetail; story: TrekStory }) {
  const hero = story.items.find((item) => item.id === story.heroId) ?? story.items[0];
  return (
    <header className="story-band relative isolate flex min-h-[min(88svh,52rem)] items-end overflow-hidden">
      <StoryHeroMedia item={hero} />
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-[linear-gradient(to_top,var(--story-bg)_0%,oklch(0.205_0.028_168/0.72)_28%,oklch(0.205_0.028_168/0.1)_62%,oklch(0_0_0/0.35)_100%)]"
      />
      <div className="wrap relative grid w-full gap-6 pt-40 pb-12 md:grid-cols-[minmax(0,1fr)_auto] md:items-end md:pb-16">
        <div className="space-y-5">
          <p className="text-xs font-medium tracking-[0.2em] text-[var(--story-ink-2)] uppercase">
            {t('story.heroKicker', {
              region: trek.regionName,
              days: trek.durationDays ?? '–',
              altitude: formatAltitude(trek.maxAltitudeM),
            })}
          </p>
          <h1 className="text-[clamp(3.25rem,9vw+1rem,9rem)] leading-[0.9] tracking-[-0.03em] text-[var(--story-ink)]">
            {trek.name}
          </h1>
          <p className="lead text-[var(--story-ink-2)]">{trek.summary}</p>
        </div>
        <a
          href="#story"
          className="inline-flex items-center gap-2 self-end justify-self-start rounded-full border border-[var(--story-rule)] bg-white/5 px-4 py-2.5 text-sm font-medium text-[var(--story-ink)] backdrop-blur-sm transition-colors hover:bg-white/15"
        >
          {t('story.heroScroll')}
          <ArrowDown className="size-4" aria-hidden="true" />
        </a>
      </div>
    </header>
  );
}
