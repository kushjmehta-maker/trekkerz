'use client';

import { useIsClient, useReducedMotion, useSaveData } from '@/hooks/use-media-prefs';
import type { StoryItem } from '@/lib/treks/story';

/** Looping hero footage. The poster is the server-rendered fallback; reduced motion and data saver keep it still. */
export function StoryHeroMedia({ item }: { item: StoryItem }) {
  const client = useIsClient();
  const reduced = useReducedMotion();
  const saveData = useSaveData();
  const still = item.poster ?? item.src;
  return (
    <div className="story-hero-media absolute inset-0">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={still} alt="" fetchPriority="high" className="absolute inset-0 size-full object-cover" />
      {client && item.kind === 'clip' && !reduced && !saveData ? (
        <video
          src={item.src}
          poster={item.poster ?? undefined}
          autoPlay
          muted
          loop
          playsInline
          disablePictureInPicture
          aria-hidden="true"
          tabIndex={-1}
          className="absolute inset-0 size-full object-cover"
        />
      ) : null}
    </div>
  );
}
