import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { t } from '@/lib/i18n';

export default function NotFound() {
  return (
    <div className="mx-auto max-w-lg px-4 py-20 text-center">
      <h1 className="text-2xl font-semibold">{t('notFound.title')}</h1>
      <p className="mt-2 text-muted-foreground">{t('notFound.body')}</p>
      <Button asChild className="mt-6">
        <Link href="/">{t('notFound.home')}</Link>
      </Button>
    </div>
  );
}
