import { ExternalLink } from 'lucide-react';
import { t } from '@/lib/i18n';

export function EvidenceLink({ url }: { url: string | null | undefined }) {
  if (!url) return <span className="text-sm text-muted-foreground">{t('review.noEvidence')}</span>;
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex items-center gap-1 text-sm font-medium text-primary underline-offset-4 hover:underline"
    >
      {t('review.viewEvidence')}
      <ExternalLink className="size-3" aria-hidden="true" />
    </a>
  );
}
