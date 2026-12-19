'use client';

import { formatDate } from '@/lib/format';
import { t } from '@/lib/i18n';
import { useSavedTreks } from './use-saved-treks';

/** Plain links (full page loads), which the service worker answers from the saved copies. */
export function SavedTrekList() {
  const treks = useSavedTreks();
  if (treks.length === 0) return <p className="text-muted-foreground">{t('offline.none')}</p>;
  return (
    <ul className="divide-y rounded-card border">
      {treks.map((trek) => (
        <li key={trek.slug}>
          <a href={trek.path} className="block p-4 hover:bg-muted/50">
            <span className="block font-medium text-primary">{trek.name}</span>
            <span className="block text-sm text-muted-foreground">
              {t('offline.savedOn', { date: formatDate(trek.savedAt) })}
              {trek.gpxUrl ? ` · ${t('offline.withGpx')}` : ''}
            </span>
          </a>
        </li>
      ))}
    </ul>
  );
}
