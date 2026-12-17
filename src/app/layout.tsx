import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import './globals.css';
import { APP_NOME } from '@/lib/constants';
import { Clients } from './clients';

export const metadata: Metadata = {
  title: `${APP_NOME} — Caderno de Erros e Ciclo Dinâmico`,
  description:
    'Estudo para concursos com caderno de erros inteligente, revisão espaçada e ciclo de estudos recalculado a partir dos seus erros. Funciona offline, sem conta e sem chave de API.',
  applicationName: APP_NOME,
  manifest: '/manifest.webmanifest',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: APP_NOME,
  },
  icons: {
    icon: [
      { url: '/icons/icon.svg', type: 'image/svg+xml' },
      { url: '/icons/icon-192.png', type: 'image/png', sizes: '192x192' },
    ],
    apple: [{ url: '/icons/icon-192.png', sizes: '192x192' }],
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#fbfbfa' },
    { media: '(prefers-color-scheme: dark)', color: '#0d0e10' },
  ],
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
  viewportFit: 'cover',
};

/** Evita flash de tema: aplica a classe dark antes da primeira pintura. */
const boot = `(function(){try{var s=localStorage.getItem('focoedital:tema');var d=s?s==='escuro':matchMedia('(prefers-color-scheme: dark)').matches;var e=document.documentElement;e.classList.toggle('dark',d);e.style.colorScheme=d?'dark':'light';e.classList.add('theme-ready');}catch(e){}})();`;

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="pt-BR" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: boot }} />
        <link rel="apple-touch-icon" href="/icons/icon-192.png" />
      </head>
      <body>
        <Clients>{children}</Clients>
      </body>
    </html>
  );
}
