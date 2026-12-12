import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { canAccessArea, canReviewContent } from '@/lib/auth/roles';
import { getCurrentUser } from '@/lib/auth/session';
import { t } from '@/lib/i18n';
import { UserMenuDropdown } from './user-menu-dropdown';

export async function UserMenu() {
  const user = await getCurrentUser();

  if (!user) {
    return (
      <Button asChild size="sm">
        <Link href="/login">{t('nav.signIn')}</Link>
      </Button>
    );
  }

  return (
    <UserMenuDropdown
      displayName={user.profile.display_name}
      handle={user.profile.handle}
      avatarUrl={user.profile.avatar_url}
      tier={user.profile.tier}
      showOperator={canAccessArea(user.roles, 'operator')}
      showAdmin={canAccessArea(user.roles, 'admin')}
      showReview={!canAccessArea(user.roles, 'admin') && canReviewContent(user.roles, user.profile.tier)}
    />
  );
}
