'use client';

import { useRouter } from 'next/navigation';

/**
 * A GET form that leaves empty fields out of the URL (?month=1 instead of ?q=&region=&month=1).
 * Without JavaScript it submits as a normal GET form, which the page parses the same way.
 */
export function GetForm({ action, children, ...props }: Omit<React.ComponentProps<'form'>, 'action' | 'method'> & { action: string }) {
  const router = useRouter();
  return (
    <form
      action={action}
      method="get"
      onSubmit={(event) => {
        event.preventDefault();
        const params = new URLSearchParams();
        for (const [key, value] of new FormData(event.currentTarget)) {
          if (typeof value === 'string' && value.trim() !== '') params.append(key, value.trim());
        }
        const query = params.toString();
        router.push(query ? `${action}?${query}` : action);
      }}
      {...props}
    >
      {children}
    </form>
  );
}
