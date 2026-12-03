import { Metadata } from 'next';
import { LanguageProvider } from './components/LanguageContext';
import { OfflineProvider } from './components/OfflineContext';
import AshaShell from './components/AshaShell';

export const metadata: Metadata = {
  title: 'Kannamma ASHA Command Center',
  description: 'Maternal healthcare command center for Indian ASHA workers.',
};

export default function AshaLayout({ children }: { children: React.ReactNode }) {
  return (
    <LanguageProvider>
      <OfflineProvider>
        <AshaShell>{children}</AshaShell>
      </OfflineProvider>
    </LanguageProvider>
  );
}
