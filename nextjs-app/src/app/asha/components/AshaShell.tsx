'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import {
  LayoutDashboard,
  Users,
  Calendar,
  Brain,
  PhoneCall,
  MessageSquare,
  Settings,
  PlusCircle,
  Database,
  LogOut,
  Globe,
  RefreshCw,
  Stethoscope
} from 'lucide-react';
import { useLanguage } from './LanguageContext';
import { useOffline } from './OfflineContext';
import { Language } from '../data';

interface AshaShellProps {
  children: React.ReactNode;
}

function getInitials(name?: string): string {
  if (!name) return 'AW';
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export default function AshaShell({ children }: AshaShellProps) {
  const router = useRouter();
  const pathname = usePathname();
  const { lang, setLang, t } = useLanguage();
  const { ashaProfile, offlineMothers, lastSyncedAt, isSyncing, refreshMothers } = useOffline();
  const [langOpen, setLangOpen] = useState(false);

  const handleLogout = async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
    } finally {
      window.location.href = '/login';
    }
  };

  const menuItems = [
    { name: t('dashboard'), path: '/asha/dashboard', icon: LayoutDashboard },
    { name: t('mothers'), path: '/asha/mothers', icon: Users },
    { name: t('appointDoctor'), path: '/asha/appoint-doctor', icon: Stethoscope },
    { name: t('visits'), path: '/asha/visits', icon: Calendar },
    { name: t('insights'), path: '/asha/insights', icon: Brain },
    { name: t('emergency'), path: '/asha/emergency', icon: PhoneCall },
    { name: t('messages'), path: '/asha/messages', icon: MessageSquare },
    { name: t('settings'), path: '/asha/settings', icon: Settings },
  ];

  const languages: { code: Language; label: string }[] = [
    { code: 'en', label: 'English' },
    { code: 'hi', label: 'हिंदी (Hindi)' },
    { code: 'kn', label: 'ಕನ್ನಡ (Kannada)' },
    { code: 'ta', label: 'தமிழ் (Tamil)' },
    { code: 'te', label: 'తెలుగు (Telugu)' },
  ];

  const currentItem = menuItems.find((item) => pathname.startsWith(item.path));
  const pageTitle = currentItem ? currentItem.name : t('dashboard');

  const syncedTimeLabel = lastSyncedAt
    ? new Date(lastSyncedAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })
    : 'Connecting...';

  return (
    <div className="min-h-screen bg-[#FEFAF8] text-[#2A1525] font-sans flex flex-col lg:flex-row relative">
      {/* ── BACKGROUND GLOW DECORATIONS ── */}
      <div className="absolute top-0 right-0 w-[400px] h-[400px] bg-[#DCC9F2]/10 rounded-full blur-[100px] pointer-events-none" />
      <div className="absolute bottom-0 left-0 w-[500px] h-[500px] bg-[#F5E8E6]/25 rounded-full blur-[120px] pointer-events-none" />

      {/* ── DESKTOP FIXED SIDEBAR ── */}
      <aside className="hidden lg:flex w-72 bg-[#2A1525] text-[#FEFAF8] flex-col shrink-0 p-6 border-r border-white/[0.05] relative z-20">
        {/* Logo Section */}
        <div className="flex items-center gap-3 mb-6">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-[#C8877A] to-[#D8A48F] flex items-center justify-center font-serif text-lg font-bold text-white shadow-[0_4px_15px_rgba(200,135,122,0.3)]">
            K
          </div>
          <div>
            <h1 className="font-serif text-lg font-semibold tracking-wider bg-gradient-to-r from-[#FEFAF8] to-[#D8A48F] bg-clip-text text-transparent">
              KANNAMMA
            </h1>
            <p className="text-[10px] tracking-widest text-[#D8A48F] uppercase font-medium">ASHA Command Center</p>
          </div>
        </div>

        {/* Authenticated ASHA Profile Card */}
        <div className="bg-white/[0.04] border border-white/[0.08] rounded-2xl p-4 mb-6">
          <div className="flex items-center gap-3 mb-2">
            <div className="w-10 h-10 rounded-full bg-gradient-to-tr from-[#C8877A] to-[#D8A48F] flex items-center justify-center text-xs font-bold text-[#2A1525]">
              {getInitials(ashaProfile?.name)}
            </div>
            <div className="min-w-0">
              <p className="text-sm font-medium text-white truncate">
                {ashaProfile ? ashaProfile.name : 'Loading profile...'}
              </p>
              <p className="text-[10px] text-[#D8A48F] font-mono truncate">
                {ashaProfile ? ashaProfile.workerId : '—'}
              </p>
            </div>
          </div>
          <div className="border-t border-white/[0.06] pt-2 mt-2 flex flex-col gap-1 text-[11px] text-[#FEFAF8]/60">
            <div className="flex justify-between gap-2">
              <span>Sector:</span>
              <span className="font-medium text-white truncate">
                {ashaProfile ? ashaProfile.sector : '—'}
              </span>
            </div>
            <div className="flex justify-between gap-2">
              <span>Region:</span>
              <span className="font-medium text-white/90 truncate">
                {ashaProfile ? ashaProfile.region : '—'}
              </span>
            </div>
            <div className="flex justify-between">
              <span>Mothers:</span>
              <span className="font-medium text-[#D8A48F]">
                {offlineMothers.length}
              </span>
            </div>
          </div>
        </div>

        {/* Sidebar Navigation */}
        <nav className="flex-1 space-y-1">
          {menuItems.map((item) => {
            const isActive = pathname.startsWith(item.path);
            return (
              <Link
                key={item.path}
                href={item.path}
                className={`flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-all ${
                  isActive
                    ? 'bg-[#C8877A] text-white shadow-[0_4px_12px_rgba(200,135,122,0.25)]'
                    : 'text-[#FEFAF8]/70 hover:text-white hover:bg-white/[0.03]'
                }`}
              >
                <item.icon className="w-4.5 h-4.5" />
                <span>{item.name}</span>
              </Link>
            );
          })}
        </nav>

        {/* Sidebar Bottom DB Status & Logout */}
        <div className="border-t border-white/[0.06] pt-4 space-y-3">
          <button
            onClick={() => refreshMothers()}
            disabled={isSyncing}
            className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs bg-emerald-500/10 border border-emerald-500/25 text-emerald-300 hover:bg-emerald-500/15 transition-all cursor-pointer"
          >
            <div className="flex items-center gap-2">
              <Database className="w-3.5 h-3.5" />
              <span className="font-semibold">MySQL Live</span>
            </div>
            <span className="text-[10px] opacity-80 font-mono flex items-center gap-1">
              <RefreshCw className={`w-3 h-3 ${isSyncing ? 'animate-spin' : ''}`} />
              {syncedTimeLabel}
            </span>
          </button>

          <button
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-xs text-[#FEFAF8]/60 hover:text-white hover:bg-white/[0.05] transition-all cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Logout</span>
          </button>
        </div>
      </aside>

      {/* ── MAIN WORKSPACE CONTAINER ── */}
      <div className="flex-1 flex flex-col relative z-10 overflow-x-hidden min-h-screen pb-24 lg:pb-0">
        {/* ── TOP OPERATIONAL HEADER ── */}
        <header className="bg-white/80 backdrop-blur-md border-b border-[#C8877A]/10 px-4 lg:px-8 py-4 flex items-center justify-between sticky top-0 z-30">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-tr from-[#C8877A] to-[#D8A48F] lg:hidden flex items-center justify-center font-serif text-sm font-bold text-white shadow-md">
              K
            </div>
            <div>
              <h2 className="font-serif text-lg lg:text-xl font-bold text-[#2A1525]">
                {pageTitle}
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-2 lg:gap-3">
            {/* Real Database Sync Status & Manual Refresh */}
            <button
              onClick={() => refreshMothers()}
              disabled={isSyncing}
              title="Refresh data from MySQL database"
              className="px-3 py-1.5 rounded-full text-xs font-medium flex items-center gap-1.5 transition-all bg-emerald-500/10 text-emerald-700 border border-emerald-500/20 hover:bg-emerald-500/15 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
              <span className="hidden md:inline">
                {isSyncing ? 'Refreshing...' : `DB Synced • ${syncedTimeLabel}`}
              </span>
            </button>

            {/* Language Selector Dropdown */}
            <div className="relative">
              <button
                onClick={() => setLangOpen(!langOpen)}
                className="w-10 h-10 rounded-full border border-[#C8877A]/25 bg-white flex items-center justify-center text-[#2A1525] hover:bg-[#FEFAF8] transition-all shadow-sm"
              >
                <Globe className="w-4 h-4 text-[#C8877A]" />
              </button>

              <AnimatePresence>
                {langOpen && (
                  <>
                    <div className="fixed inset-0 z-40" onClick={() => setLangOpen(false)} />
                    <motion.div
                      initial={{ opacity: 0, y: 10, scale: 0.95 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 10, scale: 0.95 }}
                      className="absolute right-0 mt-2 w-48 bg-white border border-[#C8877A]/15 rounded-2xl shadow-xl p-2 z-50"
                    >
                      {languages.map((language) => (
                        <button
                          key={language.code}
                          onClick={() => {
                            setLang(language.code);
                            setLangOpen(false);
                          }}
                          className={`w-full text-left px-4 py-2 text-xs rounded-xl transition-all ${
                            lang === language.code
                              ? 'bg-[#C8877A]/10 text-[#C8877A] font-semibold'
                              : 'text-[#2A1525] hover:bg-[#F5E8E6]/40'
                          }`}
                        >
                          {language.label}
                        </button>
                      ))}
                    </motion.div>
                  </>
                )}
              </AnimatePresence>
            </div>

            {/* Global Add Mother shortcut */}
            <Link
              href="/asha/add-mother"
              className="bg-[#C8877A] hover:bg-[#C8877A]/95 text-white shadow-md shadow-[#C8877A]/20 px-3.5 py-2 rounded-full text-xs font-semibold flex items-center gap-1.5 transition-all"
            >
              <PlusCircle className="w-4 h-4" />
              <span className="hidden sm:inline">{t('addMother')}</span>
            </Link>
          </div>
        </header>

        {/* ── SCROLLABLE DASHBOARD CONTENT AREA ── */}
        <main className="flex-1 p-4 lg:p-8">{children}</main>
      </div>

      {/* ── MOBILE BOTTOM TABS NAVIGATION ── */}
      <nav className="fixed bottom-0 left-0 right-0 bg-[#2A1525]/95 backdrop-blur-md border-t border-white/[0.05] z-40 lg:hidden flex justify-around py-2 px-1">
        {menuItems.slice(0, 5).map((item) => {
          const isActive = pathname.startsWith(item.path);
          return (
            <Link
              key={item.path}
              href={item.path}
              className={`flex flex-col items-center justify-center p-2 rounded-xl transition-all ${
                isActive ? 'text-[#C8877A]' : 'text-[#FEFAF8]/60 hover:text-white'
              }`}
            >
              <item.icon className="w-5 h-5 mb-0.5" />
              <span className="text-[9px] font-medium tracking-wide">{item.name}</span>
            </Link>
          );
        })}
        <Link
          href="/asha/messages"
          className={`flex flex-col items-center justify-center p-2 rounded-xl transition-all ${
            pathname.startsWith('/asha/messages') ? 'text-[#C8877A]' : 'text-[#FEFAF8]/60'
          }`}
        >
          <MessageSquare className="w-5 h-5 mb-0.5" />
          <span className="text-[9px] font-medium tracking-wide">{t('messages')}</span>
        </Link>
      </nav>
    </div>
  );
}
