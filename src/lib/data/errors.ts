import { t } from '@/lib/i18n';

/**
 * Errors raised by our own database functions carry user-facing messages. Anything else, including
 * RLS and constraint violations ("... violates ..."), gets a generic message.
 */
export function databaseMessage(error: { code?: string; message: string }, fallback = t('community.failed')): string {
  return error.code && ['42501', '22023', 'P0002'].includes(error.code) && !error.message.includes('violates')
    ? error.message
    : fallback;
}
