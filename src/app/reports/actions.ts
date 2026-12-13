'use server';

import { getCurrentUser } from '@/lib/auth/session';
import { databaseMessage } from '@/lib/data/errors';
import { t } from '@/lib/i18n';
import { createClient } from '@/lib/supabase/server';
import { formFields } from '@/lib/validation/community';
import { reportSchema } from '@/lib/validation/report';

export type ReportState = { status: 'idle' | 'sent' | 'error'; message?: string };

export async function submitReport(_prev: ReportState, formData: FormData): Promise<ReportState> {
  const user = await getCurrentUser();
  if (!user) return { status: 'error', message: t('report.signIn') };
  const parsed = reportSchema.safeParse(formFields(formData, ['entityType', 'entityId', 'reason'] as const));
  if (!parsed.success) return { status: 'error', message: parsed.error.issues[0]?.message ?? t('report.failed') };

  const supabase = await createClient();
  const { error } = await supabase.from('reports').insert({
    reporter_id: user.id,
    entity_type: parsed.data.entityType,
    entity_id: parsed.data.entityId,
    reason: parsed.data.reason,
  });
  if (error) {
    if (error.code === '23505') return { status: 'error', message: t('report.duplicate') };
    return { status: 'error', message: databaseMessage(error, t('report.failed')) };
  }
  return { status: 'sent', message: t('report.sent') };
}
