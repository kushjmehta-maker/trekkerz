import { cn } from 'cn';

/** The Trekkerz mark: two ridges and a trail line, drawn to sit on the text baseline. */
export function BrandMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 24" aria-hidden="true" focusable="false" className={cn('h-[0.9em] w-auto', className)}>
      <path d="M1 22 L11 6 L16 13 L21 4 L31 22 Z" fill="currentColor" opacity="0.22" />
      <path d="M1 22 L11 6 L16 13 L21 4 L31 22" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" strokeLinecap="round" />
      <path d="M8 22 C12 19 15 20 18 17" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeDasharray="0.1 3.2" />
    </svg>
  );
}
