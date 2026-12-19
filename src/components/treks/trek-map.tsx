'use client';

import dynamic from 'next/dynamic';
import { useCallback, useState } from 'react';
import { MapIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { prefersReducedData, useInView } from '@/hooks/use-in-view';
import { t } from '@/lib/i18n';
import type { Position } from '@/lib/treks/types';
import { useStory } from './story/story-context';
import type { MapPin } from './trek-map-canvas';

// MapLibre is large; load it only when the map is about to be seen.
const TrekMapCanvas = dynamic(() => import('./trek-map-canvas'), {
  ssr: false,
  loading: () => <p className="text-sm text-muted-foreground">{t('map.loading')}</p>,
});

interface Props {
  name: string;
  styleUrl: string;
  line: Position[] | null;
  start: [number, number] | null;
  pins?: MapPin[];
}

export function TrekMap({ name, styleUrl, line, start, pins }: Props) {
  const story = useStory();
  const [ref, inView] = useInView<HTMLDivElement>('300px');
  const [requested, setRequested] = useState(false);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const handleError = useCallback(() => setFailed(true), []);

  // With data saver on, wait for an explicit tap instead of loading on scroll.
  const show = requested || (inView && !prefersReducedData());

  return (
    <div
      ref={ref}
      role="region"
      aria-label={t('map.region', { name })}
      className="relative flex aspect-[4/3] w-full items-center justify-center overflow-hidden rounded-card border bg-muted sm:aspect-[16/9]"
    >
      {failed ? (
        <div className="space-y-3 p-4 text-center">
          <p className="text-sm text-muted-foreground">{t('map.error')}</p>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setFailed(false);
              setAttempt((n) => n + 1);
            }}
          >
            {t('map.retry')}
          </Button>
        </div>
      ) : show ? (
        <TrekMapCanvas
          key={attempt}
          styleUrl={styleUrl}
          line={line}
          start={start}
          pins={pins}
          activePinId={story ? story.items[story.index]?.id : null}
          onPinClick={story?.show}
          onError={handleError}
        />
      ) : (
        <Button variant="outline" onClick={() => setRequested(true)}>
          <MapIcon aria-hidden="true" />
          {t('map.load')}
        </Button>
      )}
    </div>
  );
}
