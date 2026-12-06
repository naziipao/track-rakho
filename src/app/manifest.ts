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
    theme_color: '#f5f3ee',
    icons: [{ src: '/logo.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' }],
  };
}
