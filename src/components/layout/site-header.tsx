import Link from 'next/link';
import { Suspense } from 'react';
import { Mountain } from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';
import { t } from '@/lib/i18n';
import { UserMenu } from './user-menu';

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-rule bg-paper">
      <div className="wrap flex h-16 items-center justify-between gap-2 sm:gap-6">
        <Link
          href="/"
          className="flex items-center gap-2 rounded-sm font-display text-xl font-semibold tracking-[-0.01em] focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
          aria-label={t('nav.home')}
        >
          <Mountain className="size-5 text-brand" aria-hidden="true" />
          <span className="max-[22.5rem]:sr-only">{t('app.name')}</span>
        </Link>
        <div className="flex items-center gap-0.5 sm:gap-4">
          <nav aria-label={t('nav.primary')} className="flex sm:gap-2">
            {(
              [
                ['/treks', t('nav.treks')],
                ['/operators', t('nav.operators')],
              ] as const
            ).map(([href, label]) => (
              <Link
                key={href}
                href={href}
                className="rounded-sm px-2 py-2 text-sm font-medium text-ink-2 underline-offset-[0.4em] transition-colors duration-150 hover:text-ink hover:underline active:text-brand sm:px-3"
              >
                {label}
              </Link>
            ))}
          </nav>
          {/* Reads the session cookie, so it streams in after the static shell. */}
          <Suspense fallback={<Skeleton className="h-9 w-20 rounded-md" />}>
            <UserMenu />
          </Suspense>
        </div>
      </div>
    </header>
  );
}

