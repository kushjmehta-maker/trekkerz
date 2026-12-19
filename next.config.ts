import type { NextConfig } from 'next';

const isDev = process.env.NODE_ENV !== 'production';
// HTTPS-only directives would break `next start` on http://localhost, so they follow the site URL.
const httpsOnly = !isDev && !(process.env.NEXT_PUBLIC_SITE_URL ?? '').startsWith('http://');

function origin(url: string | undefined): string | null {
  if (!url) return null;
  try {
    return new URL(url).origin;
  } catch {
    return null;
  }
}

const supabase = origin(process.env.NEXT_PUBLIC_SUPABASE_URL);
const mapStyle = origin(process.env.NEXT_PUBLIC_MAP_STYLE_URL) ?? 'https://tiles.openfreemap.org';

/**
 * No nonces: pages are statically prerendered (Cache Components), and nonces would force dynamic
 * rendering. Inline scripts are therefore allowed; the policy's value is in limiting where scripts
 * load from and where data can be sent (connect-src, form-action, frame-ancestors).
 */
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline' https://checkout.razorpay.com${isDev ? " 'unsafe-eval'" : ''}`,
  "style-src 'self' 'unsafe-inline'",
  ["img-src 'self' data: blob:", supabase, mapStyle, 'https://*.razorpay.com https://*.rzp.io'].filter(Boolean).join(' '),
  "font-src 'self' data:",
  ["connect-src 'self'", supabase, mapStyle, 'https://*.razorpay.com', isDev ? 'ws: wss:' : null].filter(Boolean).join(' '),
  'frame-src https://*.razorpay.com',
  "worker-src 'self' blob:",
  "manifest-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  // Sign-in forms redirect to Supabase Auth and on to Google or Apple (browsers check each hop).
  ["form-action 'self' https://api.razorpay.com", supabase, 'https://accounts.google.com https://appleid.apple.com'].filter(Boolean).join(' '),
  "frame-ancestors 'none'",
  ...(httpsOnly ? ['upgrade-insecure-requests'] : []),
].join('; ');

const securityHeaders = [
  { key: 'Content-Security-Policy', value: csp },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=(self "https://checkout.razorpay.com" "https://api.razorpay.com")' },
  ...(httpsOnly ? [{ key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains' }] : []),
];

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  poweredByHeader: false,
  experimental: {
    // Keeps navigations and Server Actions pending (and retries them) when the network drops.
    useOffline: true,
  },
  turbopack: {
    rules: {
      '*.css': {
        loaders: ['@tailwindcss/turbopack'],
        as: '*.css',
      },
    },
  },
  // Next.js also serves the home page at /index; send it to the one canonical URL.
  async redirects() {
    return [{ source: '/index', destination: '/', permanent: true }];
  },
  async headers() {
    return [
      { source: '/(.*)', headers: securityHeaders },
      {
        source: '/sw.js',
        headers: [
          { key: 'Cache-Control', value: 'no-cache, no-store, must-revalidate' },
          { key: 'Content-Type', value: 'application/javascript; charset=utf-8' },
          { key: 'Service-Worker-Allowed', value: '/' },
        ],
      },
    ];
  },
};

export default nextConfig;
