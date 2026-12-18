import Link from 'next/link';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { formatDate } from '@/lib/format';
import { t } from '@/lib/i18n';
import { company, hasPlaceholders } from '@/lib/legal/company';
import type { LegalDocument } from '@/lib/legal/content';

export const LEGAL_LINKS = [
  ['/terms', 'legal.terms'],
  ['/privacy', 'legal.privacy'],
  ['/refunds', 'legal.refunds'],
  ['/operator-terms', 'legal.operatorTerms'],
  ['/contact', 'legal.contact'],
] as const;

function slug(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

export function LegalHeader({ title }: { title: string }) {
  return (
    <header className="space-y-3">
      <h1 className="text-2xl font-semibold">{title}</h1>
      <p className="text-sm text-muted-foreground">{t('legal.updated', { date: formatDate(company.policiesUpdated) })}</p>
      {hasPlaceholders() ? (
        <Alert>
          <AlertDescription>{t('legal.draftNotice')}</AlertDescription>
        </Alert>
      ) : null}
    </header>
  );
}

export function LegalNav({ current }: { current: string }) {
  return (
    <nav aria-label={t('legal.related')} className="border-t pt-6">
      <ul className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
        {LEGAL_LINKS.filter(([href]) => href !== current).map(([href, label]) => (
          <li key={href}>
            <Link href={href} className="text-primary underline-offset-4 hover:underline">
              {t(label)}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

export function LegalPage({ document, path }: { document: LegalDocument; path: string }) {
  return (
    <article className="mx-auto w-full max-w-2xl space-y-8 px-4 py-10">
      <LegalHeader title={document.title} />
      {document.sections.map((section) => {
        const id = slug(section.heading);
        return (
          <section key={id} aria-labelledby={id} className="space-y-3">
            <h2 id={id} className="text-lg font-semibold">
              {section.heading}
            </h2>
            {section.blocks.map((block, i) =>
              typeof block === 'string' ? (
                <p key={i} className="leading-relaxed">
                  {block}
                </p>
              ) : (
                <ul key={i} className="list-disc space-y-1.5 pl-5 leading-relaxed">
                  {block.list.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              ),
            )}
          </section>
        );
      })}
      <LegalNav current={path} />
    </article>
  );
}
