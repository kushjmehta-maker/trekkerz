import type { Metadata } from 'next';
import { Suspense } from 'react';
import { ExternalLink } from 'lucide-react';
import { approvePartnerApplication, rejectPartnerApplication, savePartner } from '@/app/admin/manage-actions';
import { AdminFrame, AdminShell } from '@/components/admin/admin-frame';
import { ManageForm } from '@/components/admin/manage-form';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { NativeSelect } from '@/components/ui/native-select';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { getRegions } from '@/lib/data/treks';
import { formatDate } from '@/lib/format';
import { parsePoint } from '@/lib/gear/location';
import { t } from '@/lib/i18n';
import { PARTNER_CHECKS, REQUIRED_PARTNER_CHECKS } from '@/lib/onboarding/rules';
import { createClient } from '@/lib/supabase/server';

export const metadata: Metadata = { title: t('admin.partners.title'), robots: { index: false } };

export default function AdminPartnersPage() {
  return (
    <AdminShell>
      <h1 className="text-2xl font-semibold">{t('admin.partners.title')}</h1>
      <Suspense fallback={<Skeleton className="h-96 w-full rounded-card" />}>
        <AdminFrame area="staff" path="/admin/partners">
          <Partners />
        </AdminFrame>
      </Suspense>
    </AdminShell>
  );
}

interface PartnerValues {
  name: string;
  city: string;
  type: 'rental' | 'retail';
  url: string;
  affiliateCode: string;
  regionId: string;
  lat: string;
  lon: string;
}

function PartnerFields({ prefix, values, regions }: { prefix: string; values: PartnerValues; regions: { id: string; name: string }[] }) {
  const field = (name: keyof PartnerValues, label: string, extra: React.ComponentProps<typeof Input> = {}, wide = false) => (
    <div className={wide ? 'space-y-1 sm:col-span-2' : 'space-y-1'}>
      <Label htmlFor={`${prefix}-${name}`}>{label}</Label>
      <Input id={`${prefix}-${name}`} name={name} defaultValue={values[name]} {...extra} />
    </div>
  );
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {field('name', t('admin.partners.fields.name'), { required: true, maxLength: 120 })}
      {field('city', t('admin.partners.fields.city'), { required: true, maxLength: 80 })}
      <div className="space-y-1">
        <Label htmlFor={`${prefix}-type`}>{t('admin.partners.fields.type')}</Label>
        <NativeSelect id={`${prefix}-type`} name="type" defaultValue={values.type}>
          <option value="rental">{t('gear.type.rental')}</option>
          <option value="retail">{t('gear.type.retail')}</option>
        </NativeSelect>
      </div>
      <div className="space-y-1">
        <Label htmlFor={`${prefix}-regionId`}>{t('admin.partners.fields.region')}</Label>
        <NativeSelect id={`${prefix}-regionId`} name="regionId" defaultValue={values.regionId}>
          <option value="">{t('admin.partners.fields.noRegion')}</option>
          {regions.map((r) => (
            <option key={r.id} value={r.id}>
              {r.name}
            </option>
          ))}
        </NativeSelect>
      </div>
      {field('url', t('admin.partners.fields.url'), { type: 'url', required: true, maxLength: 300 }, true)}
      {field('affiliateCode', t('admin.partners.fields.affiliateCode'), { maxLength: 120 })}
      <div />
      {field('lat', t('admin.partners.fields.lat'), { inputMode: 'decimal', 'aria-describedby': `${prefix}-coords-hint` })}
      {field('lon', t('admin.partners.fields.lon'), { inputMode: 'decimal', 'aria-describedby': `${prefix}-coords-hint` })}
      <p id={`${prefix}-coords-hint`} className="text-xs text-muted-foreground sm:col-span-2">
        {t('admin.partners.fields.coordinatesHint')}
      </p>
    </div>
  );
}

function ExternalAnchor({ href, label }: { href: string; label: string }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 break-all text-primary underline-offset-4 hover:underline">
      {label}
      <ExternalLink className="size-3 shrink-0" aria-hidden="true" />
    </a>
  );
}

async function Partners() {
  const supabase = await createClient();
  const [pending, decided, partners, regions] = await Promise.all([
    supabase.from('gear_partner_applications').select('*').eq('status', 'pending').order('created_at'),
    supabase
      .from('gear_partner_applications')
      .select('id, name, status, review_note, reviewed_at')
      .neq('status', 'pending')
      .order('reviewed_at', { ascending: false })
      .limit(10),
    supabase.from('gear_partners').select('id, name, city, type, url, affiliate_code, region_id, location, active').order('name'),
    getRegions(),
  ]);
  const regionOptions = regions.map((r) => ({ id: r.id, name: r.name }));
  const regionName = new Map(regions.map((r) => [r.id, r.name]));

  return (
    <div className="space-y-10">
      <p className="text-sm text-muted-foreground">{t('admin.partners.intro')}</p>

      <section aria-labelledby="applications-title" className="space-y-4">
        <h2 id="applications-title" className="text-lg font-semibold">
          {t('admin.partners.applicationsTitle')}
        </h2>
        {(pending.data ?? []).length === 0 ? (
          <p className="text-sm text-muted-foreground">{t('admin.partners.noApplications')}</p>
        ) : (
          <ul className="space-y-4">
            {(pending.data ?? []).map((app) => (
              <li key={app.id} className="space-y-4 rounded-card border bg-card p-4">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-semibold">{app.name}</h3>
                  <Badge variant="secondary">{t(`gear.type.${app.type}`)}</Badge>
                  <span className="text-sm text-muted-foreground">{app.city}</span>
                  <span className="ml-auto text-xs text-muted-foreground">{t('admin.partners.appliedOn', { date: formatDate(app.created_at) })}</span>
                </div>
                <dl className="grid gap-1 text-sm sm:grid-cols-2">
                  <div>
                    <dt className="inline text-muted-foreground">{t('admin.partners.applicant.contact')}: </dt>
                    <dd className="inline">
                      {app.contact_name} · {app.contact_email}
                    </dd>
                  </div>
                  <div>
                    <dt className="inline text-muted-foreground">{t('admin.partners.applicant.phone')}: </dt>
                    <dd className="inline">{app.contact_phone}</dd>
                  </div>
                  <div>
                    <dt className="inline text-muted-foreground">{t('admin.partners.applicant.registration')}: </dt>
                    <dd className="inline">{app.registration_info}</dd>
                  </div>
                  <div>
                    <dt className="inline text-muted-foreground">{t('admin.partners.applicant.region')}: </dt>
                    <dd className="inline">{(app.region_id && regionName.get(app.region_id)) || '–'}</dd>
                  </div>
                  {app.website ? (
                    <div>
                      <dt className="inline text-muted-foreground">{t('admin.partners.applicant.website')}: </dt>
                      <dd className="inline">
                        <ExternalAnchor href={app.website} label={app.website} />
                      </dd>
                    </div>
                  ) : null}
                  {app.maps_url ? (
                    <div>
                      <dt className="inline text-muted-foreground">{t('admin.partners.applicant.maps')}: </dt>
                      <dd className="inline">
                        <ExternalAnchor href={app.maps_url} label={t('admin.partners.applicant.maps')} />
                      </dd>
                    </div>
                  ) : null}
                  {app.description ? (
                    <div className="sm:col-span-2">
                      <dt className="inline text-muted-foreground">{t('admin.partners.applicant.about')}: </dt>
                      <dd className="inline whitespace-pre-line">{app.description}</dd>
                    </div>
                  ) : null}
                </dl>

                <ManageForm action={approvePartnerApplication} className="space-y-4 rounded-lg border p-3">
                  <h4 className="text-sm font-semibold">{t('admin.partners.approveTitle')}</h4>
                  <input type="hidden" name="applicationId" value={app.id} />
                  <PartnerFields
                    prefix={`app-${app.id}`}
                    regions={regionOptions}
                    values={{
                      name: app.name,
                      city: app.city,
                      type: app.type,
                      url: app.website ?? app.maps_url ?? '',
                      affiliateCode: '',
                      regionId: app.region_id ?? '',
                      lat: '',
                      lon: '',
                    }}
                  />
                  <fieldset className="space-y-2">
                    <legend className="text-sm font-medium">{t('admin.partners.checksTitle')}</legend>
                    <p className="text-xs text-muted-foreground">{t('admin.partners.checksIntro')}</p>
                    {PARTNER_CHECKS.map((check) => (
                      <label key={check} className="flex items-center gap-2 text-sm">
                        <input type="checkbox" name="checks" value={check} className="size-4 accent-primary" />
                        {t(`admin.partners.checks.${check}`)}
                        {REQUIRED_PARTNER_CHECKS.includes(check) ? <Badge variant="secondary">{t('admin.operators.required')}</Badge> : null}
                      </label>
                    ))}
                  </fieldset>
                  <div className="space-y-1">
                    <Label htmlFor={`app-${app.id}-note`}>{t('admin.partners.note')}</Label>
                    <Textarea id={`app-${app.id}-note`} name="note" rows={2} maxLength={1000} />
                  </div>
                  <Button type="submit" size="sm">
                    {t('admin.partners.approve')}
                  </Button>
                </ManageForm>

                <ManageForm action={rejectPartnerApplication} className="space-y-2">
                  <input type="hidden" name="applicationId" value={app.id} />
                  <div className="space-y-1">
                    <Label htmlFor={`reject-${app.id}-note`}>{t('admin.partners.note')}</Label>
                    <Textarea id={`reject-${app.id}-note`} name="note" rows={2} maxLength={1000} aria-describedby={`reject-${app.id}-hint`} />
                    <p id={`reject-${app.id}-hint`} className="text-xs text-muted-foreground">
                      {t('admin.partners.noteHint')}
                    </p>
                  </div>
                  <Button type="submit" size="sm" variant="outline" data-confirm={t('admin.partners.rejectConfirm')}>
                    {t('admin.partners.reject')}
                  </Button>
                </ManageForm>
              </li>
            ))}
          </ul>
        )}
        {(decided.data ?? []).length > 0 ? (
          <div className="space-y-2">
            <h3 className="text-sm font-semibold">{t('admin.partners.decidedTitle')}</h3>
            <ul className="space-y-1 text-sm">
              {(decided.data ?? []).map((app) => (
                <li key={app.id}>
                  <span className="font-medium">{app.name}</span>{' '}
                  <span className="text-muted-foreground">
                    {t('admin.partners.decidedOn', {
                      status: t(`admin.partners.status.${app.status as 'approved' | 'rejected'}`),
                      date: app.reviewed_at ? formatDate(app.reviewed_at) : '',
                    })}
                    {app.review_note ? ` · ${app.review_note}` : ''}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </section>

      <section aria-labelledby="partners-title" className="space-y-4">
        <h2 id="partners-title" className="text-lg font-semibold">
          {t('admin.partners.partnersTitle')}
        </h2>
        {(partners.data ?? []).length === 0 ? (
          <p className="text-sm text-muted-foreground">{t('admin.partners.none')}</p>
        ) : (
          <ul className="space-y-3">
            {(partners.data ?? []).map((partner) => {
              const point = parsePoint(partner.location);
              return (
                <li key={partner.id} className="rounded-card border bg-card">
                  <details>
                    <summary className="flex cursor-pointer flex-wrap items-center gap-2 p-4">
                      <span className="font-medium">{partner.name}</span>
                      <span className="text-sm text-muted-foreground">
                        {partner.city} · {t(`gear.type.${partner.type}`)}
                      </span>
                      {partner.active ? null : <Badge variant="warning">{t('admin.partners.hidden')}</Badge>}
                    </summary>
                    <ManageForm action={savePartner} className="space-y-3 border-t p-4">
                      <input type="hidden" name="partnerId" value={partner.id} />
                      <PartnerFields
                        prefix={`partner-${partner.id}`}
                        regions={regionOptions}
                        values={{
                          name: partner.name,
                          city: partner.city,
                          type: partner.type,
                          url: partner.url,
                          affiliateCode: partner.affiliate_code ?? '',
                          regionId: partner.region_id ?? '',
                          lat: point ? String(point.lat) : '',
                          lon: point ? String(point.lon) : '',
                        }}
                      />
                      <label className="flex items-center gap-2 text-sm">
                        <input type="checkbox" name="active" value="on" defaultChecked={partner.active} className="size-4 accent-primary" />
                        {t('admin.partners.fields.active')}
                      </label>
                      <Button type="submit" size="sm">
                        {t('admin.partners.save')}
                      </Button>
                    </ManageForm>
                  </details>
                </li>
              );
            })}
          </ul>
        )}
        <details className="rounded-card border bg-card">
          <summary className="cursor-pointer p-4 font-medium">{t('admin.partners.addTitle')}</summary>
          <ManageForm action={savePartner} className="space-y-3 border-t p-4">
            <input type="hidden" name="partnerId" value="" />
            <PartnerFields
              prefix="new-partner"
              regions={regionOptions}
              values={{ name: '', city: '', type: 'rental', url: '', affiliateCode: '', regionId: '', lat: '', lon: '' }}
            />
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" name="active" value="on" defaultChecked className="size-4 accent-primary" />
              {t('admin.partners.fields.active')}
            </label>
            <Button type="submit" size="sm">
              {t('admin.partners.add')}
            </Button>
          </ManageForm>
        </details>
      </section>
    </div>
  );
}
