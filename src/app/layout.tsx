import type { Metadata, Viewport } from 'next';
import localFont from 'next/font/local';
import './globals.css';
import ServiceWorkerRegister from '@/components/ServiceWorkerRegister';

// Fonts are loaded through next/font: the files are preloaded with the page and
// a size-matched fallback font is used while they load, so text doesn't jump.
// Only the Latin character set is loaded (anything else falls back to the system font).
const manrope = localFont({
  src: '../../node_modules/@fontsource-variable/manrope/files/manrope-latin-wght-normal.woff2',
  weight: '200 800',
  display: 'swap',
  variable: '--font-manrope',
});

const fraunces = localFont({
  src: '../../node_modules/@fontsource-variable/fraunces/files/fraunces-latin-opsz-normal.woff2',
  weight: '100 900',
  display: 'swap',
  variable: '--font-fraunces',
  fallback: ['Georgia', 'serif'],
});

export const metadata: Metadata = {
  title: 'Track Rakho',
  description: 'Personal Academic Planner',
  icons: {
    icon: [
      { url: '/logo.svg', type: 'image/svg+xml' },
      { url: '/logo.png?v=2', type: 'image/png' },
    ],
    shortcut: '/logo.png?v=2',
    apple: [{ url: '/logo.png?v=2', sizes: '180x180', type: 'image/png' }],
  },
  appleWebApp: {
    capable: true,
    title: 'Track Rakho',
    statusBarStyle: 'default',
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#f5f3ee' },
    { media: '(prefers-color-scheme: dark)', color: '#121110' },
  ],
};

// Applies the saved dark mode + colour theme before the first paint,
// so the page doesn't flash the wrong colours on load.
const themeBootScript = `
try {
  var d = document.documentElement;
  var mode = localStorage.getItem('uniflow_theme');
  if (mode === 'dark' || (!mode && window.matchMedia('(prefers-color-scheme: dark)').matches)) {
    d.classList.add('dark');
  }
  var t = localStorage.getItem('track-rakho-theme');
  if (t) d.dataset.theme = t;
} catch (e) {}
`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${manrope.variable} ${fraunces.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeBootScript }} />
      </head>
      <body className="min-h-screen bg-bg font-sans text-ink antialiased">
        {children}
        <ServiceWorkerRegister />
      </body>
    </html>
  );
}
