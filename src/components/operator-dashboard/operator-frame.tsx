import Link from 'next/link';
import { ExternalLink } from 'lucide-react';
import { AccessDenied } from '@/components/common/access-denied';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { canManageOperator } from '@/lib/auth/roles';
import { requireUser, type CurrentUser } from '@/lib/auth/session';
import { formatDate } from '@/lib/format';
import { t, type MessageKey } from '@/lib/i18n';
import { createClient } from '@/lib/supabase/server';

export interface ManagedOperator {
  id: string;
  slug: string;
  name: string;
  verified: boolean;
  listed: boolean;
  sponsored: boolean;
  contact_email: string | null;
  verified_at: string | null;
  verification_requested_at: string | null;
}

export type OperatorSection = 'overview' | 'verification' | 'safety' | 'batches' | 'bookings';

const NAV: Array<{ section: OperatorSection; suffix: string; label: MessageKey }> = [
  { section: 'overview', suffix: '', label: 'operator.nav.overview' },
  { section: 'verification', suffix: '/verification', label: 'operator.nav.verification' },
  { section: 'safety', suffix: '/safety', label: 'operator.nav.safety' },
  { section: 'batches', suffix: '/batches', label: 'operator.nav.batches' },
  { section: 'bookings', suffix: '/bookings', label: 'operator.nav.bookings' },
];

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/**
 * Checks the signed-in user manages this operator (RLS enforces the same on every write), then
 * renders its header and section nav around `children(operator, user)`.
 */
export async function OperatorFrame({
  params,
  section,
  children,
}: {
  params: Promise<{ operatorId: string }>;
  section: OperatorSection;
  children: (operator: ManagedOperator, user: CurrentUser) => React.ReactNode;
}) {
  const { operatorId } = await params;
  const base = `/operator/${operatorId}`;
  const user = await requireUser(`${base}${NAV.find((n) => n.section === section)!.suffix}`);
  if (!UUID.test(operatorId) || !canManageOperator(user.roles, operatorId)) {
    return <AccessDenied roleLabel={t('roles.operator_admin')} />;
  }

  const supabase = await createClient();
  const { data: operator } = await supabase
    .from('operators')
    .select('id, slug, name, verified, listed, sponsored, contact_email, verified_at, verification_requested_at')
    .eq('id', operatorId)
    .maybeSingle();
  if (!operator) return <AccessDenied roleLabel={t('roles.operator_admin')} />;

  return (
    <div className="space-y-6">
      <header className="space-y-3">
        <p className="text-sm text-muted-foreground">
          <Link href="/operator" className="hover:text-foreground hover:underline">
            {t('operator.title')}
          </Link>
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-2xl font-semibold">{operator.name}</h1>
          <Badge variant={operator.verified ? 'success' : 'secondary'}>
            {operator.verified ? t('operator.verified') : t('operator.unverified')}
          </Badge>
          {operator.listed ? null : <Badge variant="warning">{t('operator.unlisted')}</Badge>}
          {operator.sponsored ? <Badge variant="outline">{t('operator.sponsored')}</Badge> : null}
          {operator.listed ? (
            <Link
              href={`/operators/${operator.slug}`}
              className="ml-auto inline-flex items-center gap-1 text-sm text-primary underline-offset-4 hover:underline"
            >
              {t('operator.publicPage')}
              <ExternalLink className="size-3.5" aria-hidden="true" />
            </Link>
          ) : null}
        </div>
        {!operator.listed ? (
          <Alert>
            <AlertDescription>{t('operator.pendingListing')}</AlertDescription>
          </Alert>
        ) : !operator.verified ? (
          <Alert>
            <AlertDescription>
              {operator.verification_requested_at
                ? t('operator.verificationRequested', {
                    date: formatDate(operator.verification_requested_at),
                    email: operator.contact_email ?? user.email ?? '',
                  })
                : t('operator.pendingVerification', { email: operator.contact_email ?? user.email ?? '' })}
            </AlertDescription>
          </Alert>
        ) : null}
      </header>
      <nav aria-label={t('operator.nav.label')} className="-mx-4 overflow-x-auto border-b px-4">
        <ul className="flex gap-1 text-sm whitespace-nowrap">
          {NAV.map((item) => (
            <li key={item.section}>
              <Link
                href={`${base}${item.suffix}`}
                aria-current={item.section === section ? 'page' : undefined}
                className="inline-block border-b-2 border-transparent px-3 py-2 text-muted-foreground hover:text-foreground aria-[current=page]:border-primary aria-[current=page]:text-foreground"
              >
                {t(item.label)}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      {children(operator, user)}
    </div>
  );
}

export function OperatorShell({ children }: { children: React.ReactNode }) {
  return <div className="mx-auto w-full max-w-4xl space-y-6 px-4 py-8">{children}</div>;
}
