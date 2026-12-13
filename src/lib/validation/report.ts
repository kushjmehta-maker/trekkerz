import { z } from 'zod';
import { t } from '@/lib/i18n';

export const REPORT_ENTITIES = ['trek', 'review', 'question', 'answer', 'media', 'condition_report', 'operator', 'profile'] as const;
export type ReportEntity = (typeof REPORT_ENTITIES)[number];

export const reportSchema = z.object({
  entityType: z.enum(REPORT_ENTITIES, t('validation.id')),
  entityId: z.uuid(t('validation.id')),
  reason: z.string().trim().min(3, t('validation.reportReason')).max(1000, t('validation.reportReason')),
});
