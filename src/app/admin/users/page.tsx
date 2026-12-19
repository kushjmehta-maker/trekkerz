import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import { grantRole, revokeRole, setUserTier } from '@/app/admin/manage-actions';
import { AdminFrame, AdminShell } from '@/components/admin/admin-frame';
import { ManageForm } from '@/components/admin/manage-form';
import { GetForm } from '@/components/common/get-form';
import { TierBadge } from '@/components/common/tier-badge';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { NativeSelect } from '@/components/ui/native-select';
import { Skeleton } from '@/components/ui/skeleton';
import { TIERS } from '@/lib/auth/roles';
import { formatDate } from '@/lib/format';
import { t } from '@/lib/i18n';
import { createClient } from '@/lib/supabase/server';

export const metadata: Metadata = { title: t('admin.users.title'), robots: { index: false } };

export default function AdminUsersPage({ searchParams }: PageProps<'/admin/users'>) {
  return (
    <AdminShell>
      <h1 className="text-2xl font-semibold">{t('admin.users.title')}</h1>
      <Suspense fallback={<Skeleton className="h-96 w-full rounded-card" />}>
        <AdminFrame area="admin" path="/admin/users">
          <Users searchParams={searchParams} />
        </AdminFrame>
      </Suspense>
    </AdminShell>
  );
}

/** Keep search text to characters that are safe inside a PostgREST `or` filter and an ILIKE pattern. */
function cleanQuery(value: string | string[] | undefined): string {
  const raw = Array.isArray(value) ? value[0] : value;
  return (raw ?? '').replace(/[^\p{L}\p{N} _.-]/gu, '').trim().slice(0, 60);
}

async function Users({ searchParams }: { searchParams: PageProps<'/admin/users'>['searchParams'] }) {
  const q = cleanQuery((await searchParams).q);
  const supabase = await createClient();
  let query = supabase.from('profiles').select('user_id, handle, display_name, tier, created_at').order('created_at', { ascending: false }).limit(25);
  if (q) {
    const pattern = `%${q.replace(/[_]/g, '\\_')}%`;
    query = query.or(`handle.ilike.${pattern},display_name.ilike.${pattern}`);
  }
  const [{ data: profiles }, { data: operators }] = await Promise.all([query, supabase.from('operators').select('id, name').order('name')]);
  const ids = (profiles ?? []).map((p) => p.user_id);
  const { data: roles } = ids.length
    ? await supabase.from('user_roles').select('id, user_id, role, operators(name)').in('user_id', ids)
    : { data: [] };

  return (
    <div className="space-y-6">
      <p className="text-sm text-muted-foreground">{t('admin.users.intro')}</p>
      <GetForm action="/admin/users" role="search" className="flex flex-wrap items-end gap-2">
        <div className="space-y-1">
          <Label htmlFor="user-q">{t('admin.users.search')}</Label>
          <Input id="user-q" name="q" type="search" defaultValue={q} className="w-64" />
        </div>
        <Button type="submit" variant="outline">
          {t('admin.users.searchButton')}
        </Button>
      </GetForm>
      {!q ? <h2 className="font-semibold">{t('admin.users.recent')}</h2> : null}
      {(profiles ?? []).length === 0 ? <p className="text-muted-foreground">{t('admin.users.none')}</p> : null}
      <ul className="space-y-4">
        {(profiles ?? []).map((profile) => {
          const userRoles = (roles ?? []).filter((r) => r.user_id === profile.user_id);
          return (
            <li key={profile.user_id} className="space-y-3 rounded-card border bg-card p-4">
              <div className="flex flex-wrap items-center gap-2">
                <Link href={`/u/${profile.handle}`} className="font-semibold text-primary underline-offset-4 hover:underline">
                  {profile.display_name}
                </Link>
                <span className="text-sm text-muted-foreground">@{profile.handle}</span>
                <TierBadge tier={profile.tier} />
                <span className="ml-auto text-xs text-muted-foreground">{t('admin.users.joined', { date: formatDate(profile.created_at) })}</span>
              </div>

              <div className="space-y-1">
                <p className="text-sm font-medium">{t('admin.users.roles')}</p>
                {userRoles.length === 0 ? <p className="text-sm text-muted-foreground">{t('account.noRoles')}</p> : null}
                <ul className="flex flex-wrap gap-2">
                  {userRoles.map((role) => (
                    <li key={role.id}>
                      <ManageForm action={revokeRole} className="flex items-center gap-1 space-y-0">
                        <input type="hidden" name="roleId" value={role.id} />
                        <Badge variant="outline">
                          {t(`roles.${role.role}`)}
                          {role.operators ? `: ${role.operators.name}` : ''}
                        </Badge>
                        <Button type="submit" size="sm" variant="ghost" className="h-7 px-2 text-xs">
                          {t('admin.users.revoke')}
                        </Button>
                      </ManageForm>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <ManageForm action={setUserTier}>
                  <input type="hidden" name="userId" value={profile.user_id} />
                  <Label htmlFor={`tier-${profile.user_id}`}>{t('admin.users.tier')}</Label>
                  <div className="flex gap-2">
                    <NativeSelect id={`tier-${profile.user_id}`} name="tier" defaultValue={profile.tier} aria-describedby={`tier-${profile.user_id}-note`}>
                      {TIERS.map((tier) => (
                        <option key={tier} value={tier}>
                          {t(`tiers.${tier}`)}
                        </option>
                      ))}
                    </NativeSelect>
                    <Button type="submit" size="sm" variant="outline">
                      {t('admin.users.setTier')}
                    </Button>
                  </div>
                  <p id={`tier-${profile.user_id}-note`} className="text-xs text-muted-foreground">
                    {t('admin.users.tierNote')}
                  </p>
                </ManageForm>

                <ManageForm action={grantRole}>
                  <input type="hidden" name="userId" value={profile.user_id} />
                  <Label htmlFor={`role-${profile.user_id}`}>{t('admin.users.role')}</Label>
                  <div className="flex flex-wrap gap-2">
                    <NativeSelect id={`role-${profile.user_id}`} name="role" defaultValue="moderator">
                      {(['moderator', 'admin', 'operator_admin'] as const).map((role) => (
                        <option key={role} value={role}>
                          {t(`roles.${role}`)}
                        </option>
                      ))}
                    </NativeSelect>
                    <NativeSelect name="operatorId" defaultValue="" aria-label={t('admin.users.operator')}>
                      <option value="">{t('admin.users.chooseOperator')}</option>
                      {(operators ?? []).map((op) => (
                        <option key={op.id} value={op.id}>
                          {op.name}
                        </option>
                      ))}
                    </NativeSelect>
                    <Button type="submit" size="sm" variant="outline">
                      {t('admin.users.grant')}
                    </Button>
                  </div>
                </ManageForm>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
