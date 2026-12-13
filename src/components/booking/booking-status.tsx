import { Badge } from '@/components/ui/badge';
import { t } from '@/lib/i18n';
import type { Database } from '@/lib/supabase/database.types';

type Payment = Database['public']['Enums']['payment_status'];
type Completion = Database['public']['Enums']['completion_status'];

const VARIANT: Record<Payment, 'success' | 'warning' | 'secondary' | 'outline' | 'destructive'> = {
  paid: 'success',
  pending: 'warning',
  failed: 'destructive',
  refunded: 'outline',
  expired: 'outline',
  cancelled: 'outline',
};

export function BookingStatusBadge({ payment, completion }: { payment: Payment; completion: Completion }) {
  if (payment === 'paid' && completion !== 'pending') {
    return <Badge variant={completion === 'completed' ? 'success' : 'outline'}>{t(`bookings.completion.${completion}`)}</Badge>;
  }
  return <Badge variant={VARIANT[payment]}>{t(`bookings.status.${payment}`)}</Badge>;
}
