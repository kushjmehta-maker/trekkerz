import Link from 'next/link';
import { Suspense } from 'react';
import { Skeleton } from '@/components/ui/skeleton';
import { t } from '@/lib/i18n';
import { BrandMark } from './brand-mark';
import { UserMenu } from './user-menu';

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-ink/[0.06] bg-paper/85 backdrop-blur-md backdrop-saturate-150">
      <div className="wrap flex h-16 items-center justify-between gap-2 sm:gap-6">
        <Link
          href="/"
          className="flex items-center gap-2 rounded-full font-display text-[1.375rem] font-medium tracking-[-0.02em] focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
          aria-label={t('nav.home')}
        >
          <BrandMark className="text-brand" />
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
                className="rounded-full px-2.5 py-2 text-sm font-medium text-ink-2 transition-colors duration-200 hover:bg-paper-2 hover:text-ink active:text-brand sm:px-4"
              >
                {label}
              </Link>
            ))}
          </nav>
          {/* Reads the session cookie, so it streams in after the static shell. */}
          <Suspense fallback={<Skeleton className="h-10 w-20 rounded-full" />}>
            <UserMenu />
          </Suspense>
        </div>
      </div>
    </header>
  );
}

