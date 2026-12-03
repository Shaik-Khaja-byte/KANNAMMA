import React from 'react';
import { LiveTranslationProvider } from '@/components/LiveTranslationContext';

export default function MothersModuleLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <LiveTranslationProvider>{children}</LiveTranslationProvider>;
}
