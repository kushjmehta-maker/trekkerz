import { z } from 'zod';
import { t } from '@/lib/i18n';
import { CERT_TYPES, EVIDENCE_TYPES, OTHER_TREK, USER_EVIDENCE_TYPES } from '@/lib/logbook/evidence';

const DAY_MS = 86_400_000;
export const MAX_TREK_DAYS = 90;

const id = z.uuid(t('validation.id'));
const isoDay = (date: Date) => date.toISOString().slice(0, 10);

/** `<user id>/<uuid>.<ext>` inside the owner's folder. The database re-checks the owner. */
export function evidencePathSchema(userId: string, message: string) {
  const pattern = new RegExp(
    `^${userId}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\\.(${Object.keys(EVIDENCE_TYPES).join('|')})$`,
  );
  return z.string().regex(pattern, message);
}

const optionalEvidencePath = (userId: string) =>
  z
    .string()
    .trim()
    .transform((v) => (v === '' ? null : v))
    .pipe(evidencePathSchema(userId, t('validation.evidencePath')).nullable());

const evidenceType = z
  .string()
  .transform((v) => (v === '' ? null : v))
  .pipe(z.enum(USER_EVIDENCE_TYPES, t('validation.evidenceType')).nullable());

export interface TrekLogFormValues {
  trekId: string;
  customName: string;
  startDate: string;
  endDate: string;
  maxAltitudeM: string;
  evidenceType: string;
  evidencePath: string;
  operatorId: string;
}

export function trekLogFromForm(formData: FormData): TrekLogFormValues {
  const get = (key: string) => {
    const value = formData.get(key);
    return typeof value === 'string' ? value : '';
  };
  return {
    trekId: get('trekId'),
    customName: get('customName'),
    startDate: get('startDate'),
    endDate: get('endDate'),
    maxAltitudeM: get('maxAltitudeM'),
    evidenceType: get('evidenceType'),
    evidencePath: get('evidencePath'),
    operatorId: get('operatorId'),
  };
}

/** `now` is injected so the "already started" rule is testable. Tomorrow is allowed for time-zone slack. */
export function trekLogSchema(userId: string, now: Date) {
  const latestStart = isoDay(new Date(now.getTime() + DAY_MS));
  return z
    .object({
      trekId: z.string(),
      customName: z.string().trim().max(120, t('validation.logTrek')),
      startDate: z.iso.date(t('validation.logDates')).refine((d) => d >= '1950-01-01', t('validation.logDates')),
      endDate: z.iso.date(t('validation.logDates')),
      maxAltitudeM: z
        .string()
        .trim()
        .transform((v) => (v === '' ? null : Number(v)))
        .pipe(z.number(t('validation.altitude')).int(t('validation.altitude')).min(0, t('validation.altitude')).max(8849, t('validation.altitude')).nullable()),
      evidenceType,
      evidencePath: optionalEvidencePath(userId),
      operatorId: z
        .string()
        .transform((v) => (v === '' ? null : v))
        .pipe(z.uuid(t('validation.id')).nullable()),
    })
    .superRefine((value, ctx) => {
      const listed = value.trekId !== '' && value.trekId !== OTHER_TREK;
      if (listed && !z.uuid().safeParse(value.trekId).success) {
        ctx.addIssue({ code: 'custom', path: ['trekId'], message: t('validation.logTrek') });
      }
      if (!listed && value.customName.length < 2) {
        ctx.addIssue({ code: 'custom', path: [value.trekId === OTHER_TREK ? 'customName' : 'trekId'], message: t('validation.logTrek') });
      }
      if (value.endDate < value.startDate) {
        ctx.addIssue({ code: 'custom', path: ['endDate'], message: t('validation.logDates') });
      } else if (Date.parse(value.endDate) - Date.parse(value.startDate) > MAX_TREK_DAYS * DAY_MS) {
        ctx.addIssue({ code: 'custom', path: ['endDate'], message: t('validation.logLength') });
      }
      if (value.startDate > latestStart) {
        ctx.addIssue({ code: 'custom', path: ['startDate'], message: t('validation.logFuture') });
      }
      if (value.evidencePath && !value.evidenceType) {
        ctx.addIssue({ code: 'custom', path: ['evidenceType'], message: t('validation.evidenceType') });
      }
      if (value.evidenceType && !value.evidencePath) {
        ctx.addIssue({ code: 'custom', path: ['evidencePath'], message: t('validation.evidencePath') });
      }
    })
    .transform((value) => {
      const listed = value.trekId !== '' && value.trekId !== OTHER_TREK;
      return {
        trekId: listed ? value.trekId : null,
        customName: listed ? null : value.customName,
        startDate: value.startDate,
        endDate: value.endDate,
        maxAltitudeM: value.maxAltitudeM,
        evidenceType: value.evidenceType,
        evidencePath: value.evidencePath,
        operatorId: value.operatorId,
      };
    });
}

export type TrekLogInput = z.output<ReturnType<typeof trekLogSchema>>;

export function logEvidenceSchema(userId: string) {
  return z.object({
    logId: id,
    evidenceType: z.enum(USER_EVIDENCE_TYPES, t('validation.evidenceType')),
    evidencePath: evidencePathSchema(userId, t('validation.evidencePath')),
  });
}

export interface CertificationFormValues {
  type: string;
  issuer: string;
  year: string;
  filePath: string;
}

export function certificationFromForm(formData: FormData): CertificationFormValues {
  const get = (key: string) => {
    const value = formData.get(key);
    return typeof value === 'string' ? value : '';
  };
  return { type: get('type'), issuer: get('issuer'), year: get('year'), filePath: get('filePath') };
}

export function certificationSchema(userId: string, now: Date) {
  const thisYear = now.getUTCFullYear();
  return z.object({
    type: z.enum(CERT_TYPES, t('validation.certType')),
    issuer: z.string().trim().min(2, t('validation.issuer')).max(160, t('validation.issuer')),
    year: z
      .string()
      .trim()
      .transform((v) => (v === '' ? null : Number(v)))
      .pipe(z.number(t('validation.certYear')).int(t('validation.certYear')).min(1950, t('validation.certYear')).max(thisYear, t('validation.certYear')).nullable()),
    filePath: evidencePathSchema(userId, t('validation.certFile')),
  });
}

export const deleteSchema = z.object({ id });
