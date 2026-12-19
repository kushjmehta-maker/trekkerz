import type { Metadata, Viewport } from 'next';
import { Geist_Mono, Hanken_Grotesk, Piazzolla } from 'next/font/google';
import { SiteFooter } from '@/components/layout/site-footer';
import { SiteHeader } from '@/components/layout/site-header';
import { SkipLink } from '@/components/layout/skip-link';
import { siteUrl } from '@/lib/env';
import { t } from '@/lib/i18n';
import './globals.css';
import { ServiceWorkerRegister } from '@/components/offline/service-worker-register';

const display = Piazzolla({
  variable: '--font-piazzolla',
  subsets: ['latin'],
});

const body = Hanken_Grotesk({
  variable: '--font-hanken',
  subsets: ['latin'],
});

const geistMono = Geist_Mono({
  variable: '--font-geist-mono',
  subsets: ['latin'],
});

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: { default: `${t('app.name')}: ${t('app.tagline')}`, template: `%s | ${t('app.name')}` },
  description: t('app.description'),
  applicationName: t('app.name'),
  openGraph: { type: 'website', siteName: t('app.name') },
  twitter: { card: 'summary_large_image' },
};

export const viewport: Viewport = {
  themeColor: '#2f6b52',
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="en" className={`${display.variable} ${body.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        <SkipLink />
        <SiteHeader />
        <main id="main" className="flex-1">
          {children}
        </main>
        <SiteFooter />
        <ServiceWorkerRegister />
      </body>
    </html>
  );
}

