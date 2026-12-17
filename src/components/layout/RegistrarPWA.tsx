'use client';

import { useEffect } from 'react';

/**
 * Service worker próprio, registrado só em produção — assim o `npm run dev`
 * continua com hot reload limpo. Em produção, o app shell fica em cache e o
 * app abre offline com os dados do LocalStorage.
 */
export function RegistrarPWA() {
  useEffect(() => {
    if (process.env.NODE_ENV !== 'production') return;
    if (!('serviceWorker' in navigator)) return;
    const t = window.setTimeout(() => {
      navigator.serviceWorker.register('/sw.js').catch((err) => {
        console.warn('[pwa] registro do service worker falhou', err);
      });
    }, 1200);
    return () => window.clearTimeout(t);
  }, []);
  return null;
}
