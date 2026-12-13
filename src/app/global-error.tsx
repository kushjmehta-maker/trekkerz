'use client';

import { t } from '@/lib/i18n';

/** Last resort when the root layout itself fails. Keeps to plain HTML and inline styles. */
export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="en">
      <body style={{ fontFamily: 'system-ui, sans-serif', margin: 0, padding: '5rem 1rem', textAlign: 'center', color: '#1c2126' }}>
        <h1 style={{ fontSize: '1.5rem' }}>{t('errors.title')}</h1>
        <p style={{ color: '#5f6b76', maxWidth: '32rem', margin: '0.5rem auto 1.5rem' }}>{t('errors.body')}</p>
        <button
          type="button"
          onClick={reset}
          style={{ background: '#2f6b52', color: '#fff', border: 0, borderRadius: 6, padding: '0.6rem 1.2rem', fontSize: '1rem' }}
        >
          {t('errors.retry')}
        </button>
        {error.digest ? <p style={{ fontSize: '0.75rem', color: '#5f6b76' }}>{t('errors.reference', { digest: error.digest })}</p> : null}
      </body>
    </html>
  );
}
