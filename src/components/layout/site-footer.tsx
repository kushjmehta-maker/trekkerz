import Link from 'next/link';
import { BrandMark } from '@/components/layout/brand-mark';
import { LEGAL_LINKS } from '@/components/legal/legal-page';
import { PHOTO_CREDITS } from '@/components/layout/photo-credits';
import { t } from '@/lib/i18n';

const LINKS = [
  ['/treks', 'nav.treks'],
  ['/operators', 'nav.operators'],
  ['/next-trek', 'nextTrek.cta'],
  ['/offline', 'offline.title'],
  ['/list-with-us', 'footer.forBusinesses'],
] as const;

const linkClass =
  'underline-offset-[0.3em] transition-colors duration-150 hover:text-brand-ink hover:underline focus-visible:outline-brand-ink';

export function SiteFooter() {
  return (
    <footer className="relative mt-[calc(var(--section-gap-s)+4rem)] bg-brand-deep text-brand-ink/80">
      <svg viewBox="0 0 1440 64" preserveAspectRatio="none" aria-hidden="true" focusable="false" className="absolute inset-x-0 bottom-[calc(100%-1px)] block h-10 w-full text-brand-deep md:h-16">
        <path d="M0 64 L0 40 C120 30 200 8 320 14 C430 20 470 44 600 40 C720 36 780 4 900 6 C1010 8 1060 38 1180 34 C1290 30 1360 18 1440 22 L1440 64 Z" fill="currentColor" />
      </svg>
      <div className="wrap grid gap-x-(--gap-columns) gap-y-10 pt-16 pb-10 text-sm md:grid-cols-12">
        <div className="space-y-4 md:col-span-6">
          <p className="flex items-center gap-2 font-display text-3xl font-medium text-brand-ink">
            <BrandMark />
            {t('app.name')}
          </p>
          <p className="max-w-[52ch]">{t('footer.disclaimer')}</p>
          <p className="max-w-[52ch]">{t('footer.ranking')}</p>
        </div>
        <nav aria-label={t('footer.links')} className="md:col-span-3">
          <ul className="space-y-2.5">
            {LINKS.map(([href, label]) => (
              <li key={href}>
                <Link href={href} className={linkClass}>
                  {t(label)}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <nav aria-label={t('footer.policies')} className="md:col-span-3">
          <ul className="space-y-2.5">
            {LEGAL_LINKS.map(([href, label]) => (
              <li key={href}>
                <Link href={href} className={linkClass}>
                  {t(label)}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <p data-credits className="border-t border-brand-ink/15 pt-6 text-xs md:col-span-12">
          {t('footer.photographs')}:{' '}
          {PHOTO_CREDITS.map((credit, i) => (
            <span key={credit.href}>
              {i > 0 ? ', ' : null}
              <a href={credit.href} className={linkClass}>
                {credit.subject}, {credit.author}
              </a>{' '}
              ({credit.license})
            </span>
          ))}
        </p>
      </div>
    </footer>
  );
}

