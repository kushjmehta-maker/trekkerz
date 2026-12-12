import { TriangleAlert } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { t } from '@/lib/i18n';

export function SampleBanner({ className }: { className?: string }) {
  return (
    <Alert variant="warning" role="note" className={className}>
      <TriangleAlert aria-hidden="true" />
      <AlertDescription>{t('sample.banner')}</AlertDescription>
    </Alert>
  );
}
