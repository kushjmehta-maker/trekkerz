import * as React from 'react';
import { ChevronDown } from 'lucide-react';
import { cn } from 'cn';

/** Native <select> styled like shadcn inputs: fast and accessible on low-end phones. */
function NativeSelect({ className, ...props }: React.ComponentProps<'select'>) {
  return (
    <div className="relative">
      <select
        data-slot="native-select"
        className={cn(
          'h-11 w-full appearance-none rounded-soft border border-input bg-surface py-1 pr-10 pl-4 text-base outline-none md:text-sm',
          'focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:opacity-50',
          'aria-invalid:border-destructive',
          className,
        )}
        {...props}
      />
      <ChevronDown
        className="pointer-events-none absolute top-1/2 right-3.5 size-4 -translate-y-1/2 text-muted-foreground"
        aria-hidden="true"
      />
    </div>
  );
}

export { NativeSelect };
