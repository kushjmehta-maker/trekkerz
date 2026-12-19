'use client';

import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import type { StoryItem } from '@/lib/treks/story';

interface StoryState {
  items: StoryItem[];
  index: number;
  /** Increments when something outside the reel (a map pin, a day thumbnail) picks a moment. */
  request: number;
  setIndex: (index: number) => void;
  show: (id: string) => void;
}

const StoryContext = createContext<StoryState | null>(null);

/** Shares the current story moment between the reel, the map pins and the itinerary thumbnails. */
export function StoryProvider({ items, children }: { items: StoryItem[]; children: React.ReactNode }) {
  const [index, setIndex] = useState(0);
  const [request, setRequest] = useState(0);
  const show = useCallback(
    (id: string) => {
      const i = items.findIndex((item) => item.id === id);
      if (i < 0) return;
      setIndex(i);
      setRequest((n) => n + 1);
    },
    [items],
  );
  const value = useMemo(() => ({ items, index, request, setIndex, show }), [items, index, request, show]);
  return <StoryContext value={value}>{children}</StoryContext>;
}

export function useStory() {
  return useContext(StoryContext);
}
