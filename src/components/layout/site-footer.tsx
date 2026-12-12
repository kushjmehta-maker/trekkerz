import { t } from '@/lib/i18n';

export function SiteFooter() {
  return (
    <footer className="mt-16 border-t bg-muted/50">
      <div className="mx-auto w-full max-w-6xl space-y-2 px-4 py-8 text-sm text-muted-foreground">
        <p>{t('footer.disclaimer')}</p>
        <p>{t('footer.ranking')}</p>
      </div>
    </footer>
  );
}
