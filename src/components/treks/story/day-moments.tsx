'use client';

import { Play } from 'lucide-react';
import { t } from '@/lib/i18n';
import type { StoryItem } from '@/lib/treks/story';
import { useStory } from './story-context';

/** Thumbnails of one itinerary day's photos and clips; each opens that moment in the reel. */
export function DayMoments({ items }: { items: StoryItem[] }) {
  const story = useStory();
  if (!story || items.length === 0) return null;
  return (
    <ul className="flex gap-2 overflow-x-auto pt-3 pb-1">
      {items.map((item) => (
        <li key={item.id} className="shrink-0">
          <button
            type="button"
            onClick={() => story.show(item.id)}
            aria-label={t('map.pinsLabel', { day: item.day, caption: item.caption })}
            className="group relative block size-16 overflow-hidden rounded-soft bg-paper-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus sm:size-20"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={item.thumb}
              alt=""
              loading="lazy"
              decoding="async"
              className="size-full object-cover transition-transform duration-500 group-hover:scale-110"
            />
            {item.kind === 'clip' ? (
              <span className="absolute right-1 bottom-1 grid size-5 place-items-center rounded-full bg-black/55 text-white">
                <Play className="size-2.5 translate-x-px" aria-hidden="true" />
              </span>
            ) : null}
          </button>
        </li>
      ))}
    </ul>
  );
}
