'use client';

import dynamic from 'next/dynamic';
import { Skeleton } from '@/components/ui/skeleton';
import { useInView } from '@/hooks/use-in-view';
import type { ElevationProfile } from '@/lib/treks/profile';

const ElevationChart = dynamic(() => import('./elevation-chart'), {
  ssr: false,
  loading: () => <Skeleton className="h-full w-full" />,
});

/** Recharts is loaded only when the chart scrolls near the viewport. The figure caption carries a text summary. */
export function ElevationProfileChart({ profile, maxAltitudeM }: { profile: ElevationProfile; maxAltitudeM: number | null }) {
  const [ref, inView] = useInView<HTMLDivElement>('300px');
  return (
    <div ref={ref} className="h-56 w-full sm:h-64" aria-hidden="true">
      {inView ? <ElevationChart profile={profile} maxAltitudeM={maxAltitudeM} /> : <Skeleton className="h-full w-full" />}
    </div>
  );
}
