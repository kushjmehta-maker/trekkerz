'use client';

import Link from 'next/link';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { CloudDownload, CloudOff, Loader2, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { formatDate } from '@/lib/format';
import { t } from '@/lib/i18n';
import { offlineSupported, removeSavedTrek, saveTrekOffline } from '@/lib/offline/save';
import { useSavedTreks } from './use-saved-treks';

const REFRESH_AFTER_MS = 12 * 60 * 60 * 1000;
const noSubscription = () => () => {};

/** Saves this trek page and its GPX for offline use; refreshes a stale copy on later online visits. */
export function SaveOfflineButton({ slug, name, gpxUrl }: { slug: string; name: string; gpxUrl: string | null }) {
  const saved = useSavedTreks().find((trek) => trek.slug === slug);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // False during server rendering and hydration, then the browser's real capability.
  const supported = useSyncExternalStore(noSubscription, offlineSupported, () => false);
  const refreshed = useRef(false);
  const path = `/treks/${slug}`;

  // Keep the saved copy current when the trekker comes back online, without asking.
  useEffect(() => {
    if (!saved || refreshed.current || !navigator.onLine) return;
    if (Date.now() - new Date(saved.savedAt).getTime() < REFRESH_AFTER_MS) return;
    refreshed.current = true;
    void saveTrekOffline({ slug, name, path, gpxUrl }).catch(() => {});
  }, [saved, slug, name, path, gpxUrl]);

  if (!supported) return null;

  async function save() {
    setBusy(true);
    setError(null);
    try {
      // Give a just-registered worker a moment, but save regardless: the cache is filled by this page.
      await Promise.race([navigator.serviceWorker.ready, new Promise((resolve) => setTimeout(resolve, 5000))]);
      await saveTrekOffline({ slug, name, path, gpxUrl });
    } catch {
      setError(t('offline.saveFailed'));
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    setBusy(true);
    await removeSavedTrek(slug).catch(() => {});
    setBusy(false);
  }

  if (saved) {
    return (
      <div className="flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center gap-1.5 text-sm text-muted-foreground" role="status">
          <CloudOff className="size-4" aria-hidden="true" />
          {t('offline.savedOn', { date: formatDate(saved.savedAt) })}
        </span>
        <Button type="button" variant="ghost" size="sm" onClick={remove} disabled={busy} aria-label={t('offline.removeLabel', { name })}>
          <Trash2 aria-hidden="true" />
          {t('offline.remove')}
        </Button>
        <Link href="/offline" className="text-sm text-primary underline-offset-4 hover:underline">
          {t('offline.viewSaved')}
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-1">
      <Button type="button" variant="outline" size="sm" onClick={save} disabled={busy}>
        {busy ? <Loader2 className="animate-spin motion-reduce:animate-none" aria-hidden="true" /> : <CloudDownload aria-hidden="true" />}
        {busy ? t('offline.saving') : t('offline.save')}
      </Button>
      {error ? (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
