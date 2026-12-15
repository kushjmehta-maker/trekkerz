'use server';

import { refresh } from 'next/cache';
import { getCurrentUser } from '@/lib/auth/session';
import { databaseMessage } from '@/lib/data/errors';
import { t } from '@/lib/i18n';
import { notifyPartnerApplication } from '@/lib/onboarding/notify';
import { createClient } from '@/lib/supabase/server';
import { formFields } from '@/lib/validation/community';
import { PARTNER_APPLICATION_FIELDS, partnerApplicationSchema } from '@/lib/validation/onboarding';

export type ApplyState = {
  status: 'idle' | 'sent' | 'error';
  message?: string;
  fieldErrors?: Partial<Record<string, string>>;
  values?: Record<string, string>;
};

export async function applyAsPartner(_prev: ApplyState, formData: FormData): Promise<ApplyState> {
  const values = formFields(formData, PARTNER_APPLICATION_FIELDS);
  const user = await getCurrentUser();
  if (!user) return { status: 'error', message: t('partnerApply.failed'), values };

  const parsed = partnerApplicationSchema.safeParse(values);
  if (!parsed.success) {
    const fieldErrors: Partial<Record<string, string>> = {};
    for (const issue of parsed.error.issues) fieldErrors[String(issue.path[0])] ??= issue.message;
    return { status: 'error', fieldErrors, values };
  }
  const a = parsed.data;
  const supabase = await createClient();
  const { error } = await supabase.from('gear_partner_applications').insert({
    user_id: user.id,
    name: a.name,
    city: a.city,
    type: a.type,
    region_id: a.regionId,
    website: a.website,
    maps_url: a.mapsUrl,
    contact_name: a.contactName,
    contact_email: a.contactEmail,
    contact_phone: a.contactPhone,
    registration_info: a.registrationInfo,
    description: a.description,
  });
  if (error) {
    console.error('Partner application failed', { code: error.code });
    return { status: 'error', message: databaseMessage(error, t('partnerApply.failed')), values };
  }
  await notifyPartnerApplication({
    name: a.name,
    city: a.city,
    type: a.type,
    contactName: a.contactName,
    contactEmail: a.contactEmail,
    contactPhone: a.contactPhone,
    registrationInfo: a.registrationInfo,
    link: a.website ?? a.mapsUrl,
  });
  refresh();
  return { status: 'sent', message: t('partnerApply.sent') };
}
