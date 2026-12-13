import type { Metadata } from 'next';
import { SavedTrekList } from '@/components/offline/saved-trek-list';
import { t } from '@/lib/i18n';

export const metadata: Metadata = { title: t('offline.title'), robots: { index: false } };

/** Static page, precached by the service worker and shown when a page cannot load offline. */
export default function OfflinePage() {
  return (
    <div className="mx-auto w-full max-w-2xl space-y-6 px-4 py-10">
      <div className="space-y-2">
        <h1 className="text-2xl font-semibold">{t('offline.title')}</h1>
        <p className="text-muted-foreground">{t('offline.intro')}</p>
      </div>
      <SavedTrekList />
      <p className="text-sm text-muted-foreground">{t('offline.note')}</p>
    </div>
  );
}
