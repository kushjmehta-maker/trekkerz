import { oauthLogin } from '@/app/login/actions';
import type { OAuthProvider } from '@/lib/env';
import { t } from '@/lib/i18n';
import { cn } from 'cn';

/** Google's "G" mark, in its four brand colours (Google Identity branding guidelines). */
function GoogleMark() {
  return (
    <svg viewBox="0 0 48 48" className="size-5" aria-hidden="true" focusable="false">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  );
}

/** Apple's logo (Sign in with Apple, Human Interface Guidelines). */
function AppleMark() {
  return (
    <svg viewBox="0 0 814 1000" className="size-[18px]" aria-hidden="true" focusable="false">
      <path
        fill="currentColor"
        d="M788.1 340.9c-5.8 4.5-108.2 62.2-108.2 190.5 0 148.4 130.3 200.9 134.2 202.2-.6 3.2-20.7 71.9-68.7 141.9-42.8 61.6-87.5 123.1-155.5 123.1s-85.5-39.5-164-39.5c-76.5 0-103.7 40.8-165.9 40.8s-105.6-57-155.5-127C46.7 790.7 0 663 0 541.8c0-194.4 126.4-297.5 250.8-297.5 66.1 0 121.2 43.4 162.7 43.4 39.5 0 101.1-46 176.3-46 28.5 0 130.9 2.6 198.3 99.2zm-234-181.5c31.1-36.9 53.1-88.1 53.1-139.3 0-7.1-.6-14.3-1.9-20.1-50.6 1.9-110.8 33.7-147.1 75.8-28.5 32.4-55.1 83.6-55.1 135.5 0 7.8 1.3 15.6 1.9 18.1 3.2.6 8.4 1.3 13.6 1.3 45.4 0 102.5-30.4 135.5-71.3z"
      />
    </svg>
  );
}

const STYLES: Record<OAuthProvider, { label: 'auth.google' | 'auth.apple'; className: string; Mark: () => React.JSX.Element }> = {
  // Google: white button, grey outline, dark text.
  google: {
    label: 'auth.google',
    className: 'border border-[#747775] bg-white text-[#1F1F1F] hover:bg-[#F8F9FA]',
    Mark: GoogleMark,
  },
  // Apple: black button, white logo and text.
  apple: {
    label: 'auth.apple',
    className: 'border border-black bg-black text-white hover:bg-neutral-800',
    Mark: AppleMark,
  },
};

/** "Continue with Google / Apple" buttons, in the providers' own button styles. */
export function OAuthButtons({ providers, next }: { providers: OAuthProvider[]; next: string }) {
  return (
    <div className="flex flex-col gap-2.5">
      {providers.map((provider) => {
        const { label, className, Mark } = STYLES[provider];
        return (
          <form key={provider} action={oauthLogin}>
            <input type="hidden" name="provider" value={provider} />
            <input type="hidden" name="next" value={next} />
            <button
              type="submit"
              className={cn(
                'inline-flex h-11 w-full items-center justify-center gap-3 rounded-full px-5 text-[15px] font-medium transition-colors',
                'outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50',
                className,
              )}
            >
              <Mark />
              {t(label)}
            </button>
          </form>
        );
      })}
    </div>
  );
}
