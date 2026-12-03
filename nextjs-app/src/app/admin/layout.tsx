import React from 'react';
import { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Kannamma Administrator — Staff & Security Management',
  description: 'Maternal health system administrative console for staff account provisioning and role-based access control.',
};

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-[#FEFAF8] text-[#2A1525] font-sans antialiased">
      {children}
    </div>
  );
}
