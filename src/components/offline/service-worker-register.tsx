'use client';

import { useEffect } from 'react';

/**
 * Registers public/sw.js in production builds. In development it would cache build output and fight
 * hot reloading; set NEXT_PUBLIC_ENABLE_SW=true to try it locally anyway.
 */
export function ServiceWorkerRegister() {
  useEffect(() => {
    const enabled = process.env.NODE_ENV === 'production' || process.env.NEXT_PUBLIC_ENABLE_SW === 'true';
    if (!enabled || !('serviceWorker' in navigator)) return;
    const register = () => navigator.serviceWorker.register('/sw.js', { scope: '/', updateViaCache: 'none' }).catch(() => {});
    if (document.readyState === 'complete') register();
    else window.addEventListener('load', register, { once: true });
  }, []);
  return null;
}
