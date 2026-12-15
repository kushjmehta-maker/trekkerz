import Link from 'next/link';
import { AccessDenied } from '@/components/common/access-denied';
import { canReviewContent, hasRole, isStaff } from '@/lib/auth/roles';
import { requireUser, type CurrentUser } from '@/lib/auth/session';
import { t, type MessageKey } from '@/lib/i18n';

export type AdminArea = 'content' | 'staff' | 'admin';

const NAV: Array<{ href: string; label: MessageKey; area: AdminArea }> = [
  { href: '/admin', label: 'review.navOverview', area: 'staff' },
  { href: '/admin/revisions', label: 'review.navEdits', area: 'content' },
  { href: '/admin/logs', label: 'review.navLogs', area: 'staff' },
  { href: '/admin/certifications', label: 'review.navCertificates', area: 'staff' },
  { href: '/admin/reports', label: 'admin.nav.reports', area: 'staff' },
  { href: '/admin/operators', label: 'admin.nav.operators', area: 'staff' },
  { href: '/admin/partners', label: 'admin.nav.partners', area: 'staff' },
  { href: '/admin/users', label: 'admin.nav.users', area: 'admin' },
];

function allowed(user: CurrentUser, area: AdminArea) {
  if (area === 'content') return canReviewContent(user.roles, user.profile.tier);
  if (area === 'staff') return isStaff(user.roles);
  return hasRole(user.roles, 'admin');
}

/** Checks access for an admin area (the database enforces the same rules) and renders the section nav. */
export async function AdminFrame({
  area,
  path,
  children,
}: {
  area: AdminArea;
  path: string;
  children: React.ReactNode;
}) {
  const user = await requireUser(path);
  if (!allowed(user, area)) {
    return <AccessDenied roleLabel={t(area === 'content' ? 'tiers.trail_expert' : area === 'admin' ? 'roles.admin' : 'roles.moderator')} />;
  }
  const links = NAV.filter((item) => allowed(user, item.area));
  return (
    <div className="space-y-6">
      {links.length > 1 ? (
        <nav aria-label={t('admin.title')} className="-mx-4 overflow-x-auto border-b px-4">
          <ul className="flex gap-1 text-sm whitespace-nowrap">
            {links.map((item) => {
              const current = item.href === path || (item.href !== '/admin' && path.startsWith(item.href));
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    aria-current={current ? 'page' : undefined}
                    className="inline-block border-b-2 border-transparent px-3 py-2 text-muted-foreground hover:text-foreground aria-[current=page]:border-primary aria-[current=page]:text-foreground"
                  >
                    {t(item.label)}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      ) : null}
      {children}
    </div>
  );
}

export function AdminShell({ children }: { children: React.ReactNode }) {
  return <div className="mx-auto w-full max-w-5xl space-y-6 px-4 py-8">{children}</div>;
}
