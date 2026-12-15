import Link from 'next/link';
import { LEGAL_LINKS } from '@/components/legal/legal-page';
import { t } from '@/lib/i18n';

const LINKS = [
  ['/treks', 'nav.treks'],
  ['/operators', 'nav.operators'],
  ['/next-trek', 'nextTrek.cta'],
  ['/offline', 'offline.title'],
  ['/list-with-us', 'footer.forBusinesses'],
] as const;

export function SiteFooter() {
  return (
    <footer className="mt-16 border-t bg-muted/50">
      <div className="mx-auto w-full max-w-6xl space-y-4 px-4 py-8 text-sm text-muted-foreground">
        <nav aria-label={t('footer.links')}>
          <ul className="flex flex-wrap gap-x-5 gap-y-2">
            {LINKS.map(([href, label]) => (
              <li key={href}>
                <Link href={href} className="hover:text-foreground hover:underline">
                  {t(label)}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <nav aria-label={t('footer.policies')}>
          <ul className="flex flex-wrap gap-x-5 gap-y-2">
            {LEGAL_LINKS.map(([href, label]) => (
              <li key={href}>
                <Link href={href} className="hover:text-foreground hover:underline">
                  {t(label)}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <p>{t('footer.disclaimer')}</p>
        <p>{t('footer.ranking')}</p>
      </div>
    </footer>
  );
}
