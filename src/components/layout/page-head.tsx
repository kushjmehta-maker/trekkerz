import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

/** The opening of every public listing page: one display head, one lead, then the page's own controls. */
export function PageHead({
  title,
  lead,
  before,
  children,
  className,
}: {
  title: ReactNode;
  lead?: ReactNode;
  before?: ReactNode;
  children?: ReactNode;
  className?: string;
}) {
  return (
    <header className={cn('space-y-5 pt-10 pb-10 md:pt-16 md:pb-14', className)}>
      {before}
      <h1 className="max-w-[20ch] text-display-s leading-[1.05]">{title}</h1>
      {lead ? <p className="lead text-ink-2">{lead}</p> : null}
      {children}
    </header>
  );
}
