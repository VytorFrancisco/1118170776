'use client';

import type { ReactNode } from 'react';
import { AppProvider } from '@/store/AppProvider';
import { AppShell } from '@/components/layout/AppShell';
import { RegistrarPWA } from '@/components/layout/RegistrarPWA';

export function Clients({ children }: { children: ReactNode }) {
  return (
    <AppProvider>
      <RegistrarPWA />
      <AppShell>{children}</AppShell>
    </AppProvider>
  );
}
