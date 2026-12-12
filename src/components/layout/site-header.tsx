import Link from 'next/link';
import { Suspense } from 'react';
import { Mountain } from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';
import { t } from '@/lib/i18n';
import { UserMenu } from './user-menu';

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/80">
      <div className="mx-auto flex h-14 w-full max-w-6xl items-center justify-between gap-4 px-4">
        <Link
          href="/"
          className="flex items-center gap-2 rounded-md font-semibold tracking-tight focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
          aria-label={t('nav.home')}
        >
          <Mountain className="size-5 text-primary" aria-hidden="true" />
          <span>{t('app.name')}</span>
        </Link>
        {/* Reads the session cookie, so it streams in after the static shell. */}
        <Suspense fallback={<Skeleton className="h-9 w-20 rounded-md" />}>
          <UserMenu />
        </Suspense>
      </div>
    </header>
  );
}
