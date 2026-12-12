import { BadgeCheck } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import type { Tier } from '@/lib/auth/roles';
import { tierAtLeast } from '@/lib/auth/roles';
import { t } from '@/lib/i18n';

export function TierBadge({ tier }: { tier: Tier }) {
  const verified = tierAtLeast(tier, 'verified_trekker');
  return (
    <Badge variant={verified ? 'success' : 'secondary'}>
      {verified ? <BadgeCheck aria-hidden="true" /> : null}
      {t(`tiers.${tier}`)}
    </Badge>
  );
}
