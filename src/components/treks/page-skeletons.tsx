import { Skeleton } from '@/components/ui/skeleton';

/** Fallbacks shaped like the final pages, so content streaming in does not shift the layout. */
export function TrekPageSkeleton() {
  return (
    <div className="mx-auto w-full max-w-4xl space-y-10 px-4 py-6 sm:py-10" aria-busy="true">
      <div className="space-y-4">
        <Skeleton className="h-4 w-56" />
        <Skeleton className="h-10 w-2/3" />
        <Skeleton className="h-6 w-40" />
        <Skeleton className="h-14 w-full" />
      </div>
      <Skeleton className="h-10 w-full" />
      <Skeleton className="h-40 w-full rounded-card" />
      <Skeleton className="h-64 w-full rounded-card" />
      <Skeleton className="aspect-[4/3] w-full rounded-card sm:aspect-[16/9]" />
    </div>
  );
}

export function ComparePageSkeleton() {
  return (
    <div className="mx-auto w-full max-w-4xl space-y-8 px-4 py-6 sm:py-10" aria-busy="true">
      <Skeleton className="h-4 w-48" />
      <Skeleton className="h-10 w-3/4" />
      <Skeleton className="h-32 w-full rounded-card" />
      <Skeleton className="h-80 w-full rounded-card" />
    </div>
  );
}

export function RegionPageSkeleton() {
  return (
    <div className="mx-auto w-full max-w-6xl space-y-8 px-4 py-6 sm:py-10" aria-busy="true">
      <Skeleton className="h-4 w-40" />
      <Skeleton className="h-10 w-1/2" />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }, (_, i) => (
          <Skeleton key={i} className="h-56 rounded-card" />
        ))}
      </div>
    </div>
  );
}
