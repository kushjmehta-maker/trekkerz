import Link from 'next/link';
import { Plus } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { tierAtLeast, type Tier } from '@/lib/auth/roles';
import { formatDate } from '@/lib/format';
import { t } from '@/lib/i18n';
import { createClient } from '@/lib/supabase/server';

type Status = 'pending' | 'approved' | 'rejected' | 'draft' | 'published' | 'archived';
const VARIANT: Record<Status, 'secondary' | 'success' | 'outline'> = {
  pending: 'secondary',
  draft: 'secondary',
  approved: 'success',
  published: 'success',
  rejected: 'outline',
  archived: 'outline',
};

export async function Contributions({ userId, tier }: { userId: string; tier: Tier }) {
  if (!tierAtLeast(tier, 'verified_trekker')) return null;
  const supabase = await createClient();
  const [revisions, drafts] = await Promise.all([
    supabase
      .from('trek_revisions')
      .select('id, status, created_at, review_note, treks(name, slug)')
      .eq('editor_id', userId)
      .order('created_at', { ascending: false })
      .limit(20),
    supabase
      .from('treks')
      .select('id, name, slug, status, created_at, review_note')
      .eq('created_by', userId)
      .order('created_at', { ascending: false })
      .limit(20),
  ]);

  const items = [
    ...(revisions.data ?? []).map((r) => ({
      id: r.id,
      label: t('contribute.editOf', { name: r.treks?.name ?? '' }),
      href: r.treks ? `/treks/${r.treks.slug}` : null,
      status: r.status as Status,
      date: r.created_at,
      note: r.review_note,
    })),
    ...(drafts.data ?? []).map((d) => ({
      id: d.id,
      label: t('contribute.newPage', { name: d.name }),
      href: d.status === 'published' ? `/treks/${d.slug}` : null,
      status: d.status as Status,
      date: d.created_at,
      note: d.review_note,
    })),
  ].sort((a, b) => b.date.localeCompare(a.date));

  return (
    <Card id="contributions" className="scroll-mt-20">
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
        <h2 className="font-semibold">{t('contribute.yourContributions')}</h2>
        <Button asChild size="sm" variant="outline">
          <Link href="/contribute/new">
            <Plus aria-hidden="true" />
            {t('contribute.addTrek')}
          </Link>
        </Button>
      </CardHeader>
      <CardContent>
        {items.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t('contribute.noContributions')}</p>
        ) : (
          <ul className="space-y-3">
            {items.map((item) => (
              <li key={item.id} className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  {item.href ? (
                    <Link href={item.href} className="font-medium text-primary underline-offset-4 hover:underline">
                      {item.label}
                    </Link>
                  ) : (
                    <span className="font-medium">{item.label}</span>
                  )}
                  <Badge variant={VARIANT[item.status]}>{t(`contribute.status.${item.status}`)}</Badge>
                  <span className="text-xs text-muted-foreground">{formatDate(item.date)}</span>
                </div>
                {item.note ? <p className="text-sm text-muted-foreground">{t('contribute.reviewNote', { note: item.note })}</p> : null}
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
