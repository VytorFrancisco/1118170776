'use client';

import { useCallback, useEffect, useState } from 'react';

const CHAVE = 'focoedital:tema';
export type Tema = 'claro' | 'escuro';

function preferido(): Tema {
  if (typeof window === 'undefined') return 'claro';
  const salvo = window.localStorage.getItem(CHAVE) as Tema | null;
  if (salvo === 'claro' || salvo === 'escuro') return salvo;
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'escuro' : 'claro';
}

/** Dark mode por classe no <html>, com persistência local e respeito ao SO. */
export function useTema() {
  const [tema, setTema] = useState<Tema>('claro');
  const [montado, setMontado] = useState(false);

  useEffect(() => {
    const t = preferido();
    setTema(t);
    setMontado(true);
  }, []);

  useEffect(() => {
    if (!montado) return;
    const raiz = document.documentElement;
    raiz.classList.toggle('dark', tema === 'escuro');
    raiz.style.colorScheme = tema === 'escuro' ? 'dark' : 'light';
    window.localStorage.setItem(CHAVE, tema);
  }, [tema, montado]);

  const alternar = useCallback(() => {
    setTema((t) => (t === 'escuro' ? 'claro' : 'escuro'));
  }, []);

  return { tema, alternar, montado };
}
