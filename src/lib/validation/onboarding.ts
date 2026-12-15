import { z } from 'zod';
import { t } from '@/lib/i18n';
import { DOCUMENT_KINDS, DOCUMENT_TYPES, OPERATOR_CHECKS, PARTNER_CHECKS, REQUIRED_PARTNER_CHECKS } from '@/lib/onboarding/rules';
import { personName, phone } from './booking';

const id = z.uuid(t('validation.id'));
const optional = (max: number) =>
  z
    .string()
    .trim()
    .max(max, t('validation.textTooLong', { max }))
    .transform((v) => (v === '' ? null : v));
const webAddress = z.url({ protocol: /^https?$/, error: t('validation.website') }).max(300, t('validation.website'));
const optionalWebAddress = (max: number) =>
  z
    .string()
    .trim()
    .transform((v) => (v === '' ? null : v))
    .pipe(z.url({ protocol: /^https?$/, error: t('validation.website') }).max(max, t('validation.website')).nullable());
const optionalId = z
  .string()
  .transform((v) => (v === '' ? null : v))
  .pipe(id.nullable());

const EXTENSIONS = Object.keys(DOCUMENT_TYPES).join('|');
const DOCUMENT_PATH = new RegExp(`^([0-9a-f-]{36})/[0-9a-f-]{36}\\.(${EXTENSIONS})$`);

/** A document the browser has already uploaded to `<operatorId>/<uuid>.<ext>`. */
export const documentSchema = z
  .object({
    operatorId: id,
    kind: z.enum(DOCUMENT_KINDS, t('validation.documentKind')),
    path: z.string().regex(DOCUMENT_PATH, t('validation.evidencePath')),
    fileName: z.string().trim().min(1, t('validation.evidencePath')).max(200, t('validation.evidencePath')),
  })
  .refine((v) => v.path.startsWith(`${v.operatorId}/`), { path: ['path'], message: t('validation.evidencePath') });

/** The admin checklist: `check_<key>` = "on" when ticked, `note_<key>` is optional. */
export function parseOperatorChecks(formData: FormData) {
  const operatorId = id.safeParse(formData.get('operatorId'));
  if (!operatorId.success) return null;
  const note = optional(500);
  const checks: Array<{ key: (typeof OPERATOR_CHECKS)[number]; ticked: boolean; note: string | null }> = [];
  for (const key of OPERATOR_CHECKS) {
    const parsedNote = note.safeParse(String(formData.get(`note_${key}`) ?? ''));
    if (!parsedNote.success) return null;
    checks.push({ key, ticked: formData.get(`check_${key}`) === 'on', note: parsedNote.data });
  }
  return { operatorId: operatorId.data, checks };
}

export const PARTNER_APPLICATION_FIELDS = [
  'name',
  'city',
  'type',
  'regionId',
  'website',
  'mapsUrl',
  'contactName',
  'contactEmail',
  'contactPhone',
  'registrationInfo',
  'description',
] as const;

export const partnerApplicationSchema = z
  .object({
    name: z.string().trim().min(2, t('validation.shopName')).max(120, t('validation.shopName')),
    city: z.string().trim().min(2, t('validation.city')).max(80, t('validation.city')),
    type: z.enum(['rental', 'retail'], t('validation.shopType')),
    regionId: optionalId,
    website: optionalWebAddress(300),
    mapsUrl: optionalWebAddress(500),
    contactName: personName,
    contactEmail: z.email(t('validation.email')).max(254, t('validation.email')),
    contactPhone: phone,
    registrationInfo: z.string().trim().min(5, t('validation.registrationInfo')).max(500, t('validation.registrationInfo')),
    description: optional(2000),
  })
  .refine((v) => v.website !== null || v.mapsUrl !== null, { path: ['mapsUrl'], message: t('validation.shopLink') });

const coordinate = (min: number, max: number) =>
  z
    .string()
    .trim()
    .transform((v) => (v === '' ? null : Number(v)))
    .pipe(z.number(t('validation.coordinates')).min(min, t('validation.coordinates')).max(max, t('validation.coordinates')).nullable());

const partnerFields = {
  name: z.string().trim().min(2, t('validation.shopName')).max(120, t('validation.shopName')),
  city: z.string().trim().min(2, t('validation.city')).max(80, t('validation.city')),
  type: z.enum(['rental', 'retail'], t('validation.shopType')),
  url: webAddress,
  affiliateCode: optional(120),
  regionId: optionalId,
  lat: coordinate(-90, 90),
  lon: coordinate(-180, 180),
};

function locationRule<T extends { lat: number | null; lon: number | null; type: 'rental' | 'retail' }>(value: T, ctx: z.RefinementCtx) {
  if ((value.lat === null) !== (value.lon === null)) {
    ctx.addIssue({ code: 'custom', path: ['lat'], message: t('validation.coordinates') });
  } else if (value.type === 'rental' && value.lat === null) {
    ctx.addIssue({ code: 'custom', path: ['lat'], message: t('validation.rentalLocation') });
  }
}

export const PARTNER_FIELDS = ['partnerId', 'name', 'city', 'type', 'url', 'affiliateCode', 'regionId', 'lat', 'lon', 'active'] as const;

/** Add or edit a gear partner (staff). An empty partnerId adds a new one. */
export const partnerSchema = z
  .object({ partnerId: optionalId, active: z.literal(['on', '']), ...partnerFields })
  .superRefine(locationRule);

const checkList = z.array(z.enum(PARTNER_CHECKS, t('validation.id')));

export const approveApplicationSchema = z
  .object({ applicationId: id, checks: checkList, note: optional(1000), ...partnerFields })
  .superRefine((value, ctx) => {
    locationRule(value, ctx);
    if (!REQUIRED_PARTNER_CHECKS.every((check) => value.checks.includes(check))) {
      ctx.addIssue({ code: 'custom', path: ['checks'], message: t('validation.partnerChecks') });
    }
  });

export const rejectApplicationSchema = z.object({ applicationId: id, checks: checkList, note: optional(1000) });
