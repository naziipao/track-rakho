'use client';

import { useEffect } from 'react';

// Turns on the service worker (public/sw.js) that saves the app for offline use.
// Only in production, so it doesn't get in the way while developing.
export default function ServiceWorkerRegister() {
  useEffect(() => {
    if (process.env.NODE_ENV !== 'production') return;
    if (!('serviceWorker' in navigator)) return;
    navigator.serviceWorker.register('/sw.js', { scope: '/', updateViaCache: 'none' }).catch((err) => {
      console.error('Service worker registration failed:', err);
    });
  }, []);

  return null;
}
