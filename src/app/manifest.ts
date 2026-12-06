import type { MetadataRoute } from 'next';

// Lets the app be installed ("Add to Home Screen") and open like a normal app
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Track Rakho',
    short_name: 'Track Rakho',
    description: 'Personal Academic Planner',
    start_url: '/',
    display: 'standalone',
    background_color: '#f5f3ee',
    theme_color: '#1c1d4f',
    icons: [
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      // Android shapes this one into a circle / squircle, so it has extra padding
      { src: '/icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
      { src: '/logo.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
    ],
  };
}
