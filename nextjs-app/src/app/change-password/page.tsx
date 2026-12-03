'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import { KeyRound, Lock, AlertCircle, CheckCircle2, ArrowRight } from 'lucide-react';

export default function ChangePasswordPage() {
  const router = useRouter();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (newPassword.length < 8) {
      setError('New password must be at least 8 characters long');
      return;
    }

    if (newPassword !== confirmPassword) {
      setError('New password and confirmation do not match');
      return;
    }

    if (currentPassword === newPassword) {
      setError('New password must be different from your current password');
      return;
    }

    setLoading(true);

    try {
      const res = await fetch('/api/auth/change-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          currentPassword,
          newPassword,
          confirmPassword,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data.error || 'Failed to update password');
        setLoading(false);
        return;
      }

      setSuccess(true);
      setTimeout(() => {
        const role = data.user?.role;
        if (role === 'admin') router.push('/admin/dashboard');
        else if (role === 'doctor') router.push('/doctor/dashboard');
        else if (role === 'asha') router.push('/asha/dashboard');
        else if (role === 'anc') router.push('/anc/dashboard');
        else router.push('/login');
      }, 1200);
    } catch (err) {
      console.error('Password change error:', err);
      setError('Network error occurred. Please try again.');
      setLoading(false);
    }
  };

  return (
    <div
      className="min-h-screen relative overflow-hidden flex items-center justify-center px-4 py-12"
      style={{
        background:
          'linear-gradient(155deg, #FFF8F6 0%, #FEF0ED 20%, #F8E8F0 45%, #F0DDE8 65%, #EDE0F2 85%, #F5E8F5 100%)',
      }}
    >
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: 'easeOut' }}
        className="relative z-10 w-full max-w-md"
      >
        <div className="text-center mb-6">
          <Link href="/" className="no-underline inline-block group">
            <h1 className="font-serif text-3xl font-medium tracking-wider text-[#2A1525] mb-1">
              Kann<span className="text-[#C8877A]">amma</span>
            </h1>
            <p className="text-[0.65rem] tracking-[0.2em] uppercase text-[#8A7A82] font-sans">
              Security Verification
            </p>
          </Link>
        </div>

        <div className="bg-white/90 backdrop-blur-xl border border-[#C8877A]/20 rounded-[2rem] shadow-[0_20px_60px_rgba(42,21,37,0.08)] overflow-hidden p-8 md:p-10">
          <div className="text-center mb-6">
            <div className="w-12 h-12 rounded-2xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center mx-auto mb-3">
              <KeyRound className="w-6 h-6 text-amber-700" />
            </div>
            <h2 className="font-serif text-2xl font-semibold text-[#2A1525] mb-1">
              Password Change Required
            </h2>
            <p className="text-xs text-[#8A7A82] leading-relaxed">
              For security, you must update your temporary initial password before continuing to your workspace.
            </p>
          </div>

          <AnimatePresence>
            {error && (
              <motion.div
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="mb-5 p-3.5 bg-red-50 border border-red-200 rounded-xl text-red-700 text-xs flex items-start gap-2"
              >
                <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                <span>{error}</span>
              </motion.div>
            )}
            {success && (
              <motion.div
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                className="mb-5 p-3.5 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-800 text-xs flex items-start gap-2"
              >
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span>Password updated successfully! Redirecting to workspace...</span>
              </motion.div>
            )}
          </AnimatePresence>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-[#2A1525] block">
                Current Temporary Password
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-[#8A7A82]">
                  <Lock className="w-4 h-4" />
                </div>
                <input
                  id="change-current-password"
                  type="password"
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="Enter current password"
                  className="w-full pl-10 pr-4 py-3 border border-[#C8877A]/25 focus:border-[#C8877A] rounded-xl text-sm focus:outline-none bg-white/70 text-[#2A1525]"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-[#2A1525] block">
                New Password (minimum 8 characters)
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-[#8A7A82]">
                  <KeyRound className="w-4 h-4" />
                </div>
                <input
                  id="change-new-password"
                  type="password"
                  required
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Create a strong password"
                  className="w-full pl-10 pr-4 py-3 border border-[#C8877A]/25 focus:border-[#C8877A] rounded-xl text-sm focus:outline-none bg-white/70 text-[#2A1525]"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-[#2A1525] block">
                Confirm New Password
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-[#8A7A82]">
                  <KeyRound className="w-4 h-4" />
                </div>
                <input
                  id="change-confirm-password"
                  type="password"
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Confirm new password"
                  className="w-full pl-10 pr-4 py-3 border border-[#C8877A]/25 focus:border-[#C8877A] rounded-xl text-sm focus:outline-none bg-white/70 text-[#2A1525]"
                />
              </div>
            </div>

            <button
              id="change-password-submit-btn"
              type="submit"
              disabled={loading || success}
              className="w-full mt-2 bg-[#2A1525] hover:bg-[#C8877A] disabled:bg-[#C8877A]/60 text-white py-3.5 rounded-xl text-xs font-bold tracking-wider uppercase transition-all duration-300 shadow-md flex items-center justify-center gap-2 cursor-pointer"
            >
              {loading ? 'Updating Password...' : 'Save & Proceed to Workspace'}
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>
        </div>
      </motion.div>
    </div>
  );
}
