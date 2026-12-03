'use client';

import React, { useState, useEffect, Suspense } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Shield,
  Lock,
  User,
  AlertCircle,
  ArrowRight,
  Stethoscope,
  HeartHandshake,
  Building2,
  ShieldCheck,
  ChevronRight,
  ArrowLeft,
  Heart,
} from 'lucide-react';

type UserRole = 'mother' | 'admin' | 'asha' | 'doctor' | 'anc';

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirectParam = searchParams.get('redirect');

  const [selectedRole, setSelectedRole] = useState<UserRole | null>(null);
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [doctorsList, setDoctorsList] = useState<
    { id: number; name: string; specialization: string; hospital_name: string }[]
  >([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch('/api/doctor/auth/doctors-list', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : { doctors: [] }))
      .then((d) => setDoctorsList(d.doctors || []))
      .catch(() => {});
  }, []);

  const handleRoleSelect = (role: UserRole) => {
    setError(null);
    if (role === 'mother') {
      router.push('/mothers');
      return;
    }
    if (role === 'anc') {
      // ANC is direct entry per prototype workflow
      router.push('/anc/dashboard');
      return;
    }
    setSelectedRole(role);
    if (role === 'doctor') {
      if (doctorsList.length > 0) setIdentifier(doctorsList[0].name);
      setPassword('doctor@2026');
    } else {
      setIdentifier('');
      setPassword('');
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!identifier.trim() || !password) {
      setError('Please enter your credentials and password');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const endpoint = selectedRole === 'doctor' ? '/api/doctor/auth/login' : '/api/auth/login';
      const payload =
        selectedRole === 'doctor'
          ? { name: identifier.trim(), password }
          : { identifier: identifier.trim(), password };

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data.error || 'Authentication failed. Please verify your credentials.');
        setLoading(false);
        return;
      }

      if (selectedRole === 'doctor') {
        window.location.href = '/doctor/dashboard';
        return;
      }

      // Check if role matches selected role
      if (selectedRole && data.user?.role !== selectedRole && data.user?.role !== 'admin') {
        setError(`This account does not have ${selectedRole.toUpperCase()} credentials.`);
        setLoading(false);
        return;
      }

      // Check if password change is required
      if (data.user?.must_change_password) {
        router.push('/change-password');
        return;
      }

      // Safe internal redirect
      if (redirectParam && redirectParam.startsWith('/') && !redirectParam.startsWith('//')) {
        router.push(redirectParam);
        return;
      }

      // Role-based routing
      const role = data.user?.role;
      if (role === 'admin') {
        router.push('/admin/dashboard');
      } else if (role === 'doctor') {
        router.push('/doctor/dashboard');
      } else if (role === 'asha') {
        router.push('/asha/dashboard');
      } else if (role === 'anc') {
        router.push('/anc/dashboard');
      } else {
        router.push('/');
      }
    } catch (err) {
      console.error('Login network error:', err);
      setError('Unable to connect to authentication service. Please check your network or server status.');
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
      {/* Ambient background glow effects */}
      <div
        className="absolute w-[800px] h-[800px] -right-[200px] -top-[150px] rounded-full pointer-events-none z-0"
        style={{
          background:
            'radial-gradient(circle, rgba(232,180,172,0.3) 0%, rgba(196,168,212,0.12) 40%, transparent 65%)',
          filter: 'blur(100px)',
        }}
      />
      <div
        className="absolute w-[600px] h-[600px] -left-[150px] -bottom-[100px] rounded-full pointer-events-none z-0"
        style={{
          background:
            'radial-gradient(circle, rgba(200,135,122,0.2) 0%, rgba(196,168,212,0.1) 45%, transparent 65%)',
          filter: 'blur(90px)',
        }}
      />

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, ease: 'easeOut' }}
        className="relative z-10 w-full max-w-lg"
      >
        {/* Brand header */}
        <div className="text-center mb-6">
          <Link href="/" className="no-underline inline-block group">
            <h1 className="font-serif text-4xl font-medium tracking-wider text-[#2A1525] mb-1">
              Kann<span className="text-[#C8877A]">amma</span>
            </h1>
            <p className="text-[0.65rem] tracking-[0.2em] uppercase text-[#8A7A82] font-sans font-medium">
              Maternal Healthcare Operating System
            </p>
          </Link>
        </div>

        {/* Card Container */}
        <div className="bg-white/85 backdrop-blur-2xl border border-[#C8877A]/20 rounded-[2rem] shadow-[0_20px_60px_rgba(42,21,37,0.08)] overflow-hidden p-6 md:p-8">
          <AnimatePresence mode="wait">
            {/* ─── STEP 1: SELECT YOUR ROLE ─── */}
            {!selectedRole ? (
              <motion.div
                key="step-role-selection"
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 20 }}
                transition={{ duration: 0.25 }}
                className="space-y-4"
              >
                <div className="text-center mb-6">
                  <h2 className="font-serif text-2xl font-semibold text-[#2A1525] mb-1">
                    Select Your Role
                  </h2>
                  <p className="text-xs text-[#8A7A82]">
                    Choose your designated workspace to access maternal health tools
                  </p>
                </div>

                <div className="space-y-3">
                  {/* Mother Option */}
                  <button
                    onClick={() => handleRoleSelect('mother')}
                    className="w-full group bg-gradient-to-r from-[#FDF2F0] to-white hover:from-[#F8E2DE] hover:to-[#FDF2F0]/60 border border-[#C8877A]/35 hover:border-[#C8877A] rounded-2xl p-4 text-left transition-all duration-200 hover:shadow-md flex items-center justify-between cursor-pointer"
                  >
                    <div className="flex items-center gap-3.5">
                      <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-[#C8877A] to-[#9E5D52] flex items-center justify-center shadow-md text-white shrink-0">
                        <Heart className="w-6 h-6 text-[#FEFAF8]" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="font-serif text-base font-semibold text-[#2A1525]">
                            I&apos;m a Mother
                          </h3>
                          <span className="text-[10px] uppercase font-bold px-2 py-0.5 rounded-full bg-[#F5E8E6] text-[#9E5D52]">
                            Mom Portal
                          </span>
                        </div>
                        <p className="text-xs text-[#8A7A82] mt-0.5">
                          Daily care streaks, pregnancy profile, doctor guides, journal &amp; support
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 text-[#9E5D52] text-xs font-bold font-mono shrink-0">
                      <span>Enter</span>
                      <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-all" />
                    </div>
                  </button>

                  {/* ASHA Worker Option */}
                  <button
                    onClick={() => handleRoleSelect('asha')}
                    className="w-full group bg-gradient-to-r from-rose-50/70 to-white hover:from-rose-100/80 hover:to-rose-50/50 border border-rose-200/60 hover:border-rose-300 rounded-2xl p-4 text-left transition-all duration-200 hover:shadow-md flex items-center justify-between cursor-pointer"
                  >
                    <div className="flex items-center gap-3.5">
                      <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-[#2A1525] to-[#4A2540] flex items-center justify-center shadow-md text-white shrink-0">
                        <HeartHandshake className="w-6 h-6 text-[#E8B4AC]" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="font-serif text-base font-semibold text-[#2A1525]">
                            ASHA Worker
                          </h3>
                          <span className="text-[10px] uppercase font-bold px-2 py-0.5 rounded-full bg-rose-100 text-rose-800">
                            Field Care
                          </span>
                        </div>
                        <p className="text-xs text-[#8A7A82] mt-0.5">
                          Maternal command center, patient vitals, and visit logs
                        </p>
                      </div>
                    </div>
                    <ChevronRight className="w-5 h-5 text-[#8A7A82] group-hover:text-[#2A1525] group-hover:translate-x-0.5 transition-all shrink-0" />
                  </button>

                  {/* Doctor Option */}
                  <button
                    onClick={() => handleRoleSelect('doctor')}
                    className="w-full group bg-gradient-to-r from-purple-50/70 to-white hover:from-purple-100/80 hover:to-purple-50/50 border border-purple-200/60 hover:border-purple-300 rounded-2xl p-4 text-left transition-all duration-200 hover:shadow-md flex items-center justify-between cursor-pointer"
                  >
                    <div className="flex items-center gap-3.5">
                      <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-purple-900 to-indigo-900 flex items-center justify-center shadow-md text-white shrink-0">
                        <Stethoscope className="w-6 h-6 text-purple-200" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="font-serif text-base font-semibold text-[#2A1525]">
                            Doctor / Specialist
                          </h3>
                          <span className="text-[10px] uppercase font-bold px-2 py-0.5 rounded-full bg-purple-100 text-purple-800">
                            Clinical OS
                          </span>
                        </div>
                        <p className="text-xs text-[#8A7A82] mt-0.5">
                          Patient vitals, prescription writing, reports, and SOS
                        </p>
                      </div>
                    </div>
                    <ChevronRight className="w-5 h-5 text-[#8A7A82] group-hover:text-[#2A1525] group-hover:translate-x-0.5 transition-all shrink-0" />
                  </button>

                  {/* ANC Coordinator Option (Direct access per prototype workflow) */}
                  <button
                    onClick={() => handleRoleSelect('anc')}
                    className="w-full group bg-gradient-to-r from-emerald-50/70 to-white hover:from-emerald-100/80 hover:to-emerald-50/50 border border-emerald-200/60 hover:border-emerald-300 rounded-2xl p-4 text-left transition-all duration-200 hover:shadow-md flex items-center justify-between cursor-pointer"
                  >
                    <div className="flex items-center gap-3.5">
                      <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-emerald-700 to-teal-800 flex items-center justify-center shadow-md text-white shrink-0">
                        <Building2 className="w-6 h-6 text-emerald-200" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="font-serif text-base font-semibold text-[#2A1525]">
                            ANC Coordinator
                          </h3>
                          <span className="text-[10px] uppercase font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                            Direct Entry
                          </span>
                        </div>
                        <p className="text-xs text-[#8A7A82] mt-0.5">
                          Antenatal Care Center, mother records, visits, and referrals
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 text-emerald-700 text-xs font-bold font-mono">
                      <span>Enter</span>
                      <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-all" />
                    </div>
                  </button>

                  {/* System Administrator Option */}
                  <button
                    onClick={() => handleRoleSelect('admin')}
                    className="w-full group bg-gradient-to-r from-amber-50/70 to-white hover:from-amber-100/80 hover:to-amber-50/50 border border-amber-200/60 hover:border-amber-300 rounded-2xl p-4 text-left transition-all duration-200 hover:shadow-md flex items-center justify-between cursor-pointer"
                  >
                    <div className="flex items-center gap-3.5">
                      <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-amber-800 to-stone-900 flex items-center justify-center shadow-md text-white shrink-0">
                        <ShieldCheck className="w-6 h-6 text-amber-200" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="font-serif text-base font-semibold text-[#2A1525]">
                            System Administrator
                          </h3>
                          <span className="text-[10px] uppercase font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800">
                            Security & Staff
                          </span>
                        </div>
                        <p className="text-xs text-[#8A7A82] mt-0.5">
                          Manage ASHA & Doctor accounts, roles, and system status
                        </p>
                      </div>
                    </div>
                    <ChevronRight className="w-5 h-5 text-[#8A7A82] group-hover:text-[#2A1525] group-hover:translate-x-0.5 transition-all shrink-0" />
                  </button>
                </div>
              </motion.div>
            ) : (
              /* ─── STEP 2: CREDENTIALS SIGN IN FOR SELECTED ROLE ─── */
              <motion.div
                key="step-credentials"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                transition={{ duration: 0.25 }}
              >
                {/* Back button and role badge */}
                <div className="flex items-center justify-between mb-5">
                  <button
                    onClick={() => {
                      setSelectedRole(null);
                      setError(null);
                      setPassword('');
                    }}
                    className="flex items-center gap-1.5 text-xs text-[#8A7A82] hover:text-[#2A1525] transition-colors cursor-pointer"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    <span>Change Role</span>
                  </button>

                  <span
                    className={`text-[10px] uppercase font-bold tracking-widest px-3 py-1 rounded-full ${
                      selectedRole === 'admin'
                        ? 'bg-amber-100 text-amber-900 border border-amber-300'
                        : selectedRole === 'doctor'
                        ? 'bg-purple-100 text-purple-900 border border-purple-300'
                        : 'bg-rose-100 text-[#2A1525] border border-rose-300'
                    }`}
                  >
                    {selectedRole === 'admin'
                      ? 'System Administrator'
                      : selectedRole === 'doctor'
                      ? 'Doctor / Specialist'
                      : 'ASHA Worker'}
                  </span>
                </div>

                <div className="text-center mb-6">
                  <div className="w-12 h-12 rounded-2xl bg-[#C8877A]/15 border border-[#C8877A]/30 flex items-center justify-center mx-auto mb-3 shadow-sm">
                    <Shield className="w-6 h-6 text-[#2A1525]" />
                  </div>
                  <h2 className="font-serif text-2xl font-semibold text-[#2A1525] mb-1">
                    Sign In
                  </h2>
                  <p className="text-xs text-[#8A7A82]">
                    Enter your verified credentials to enter your workspace
                  </p>
                </div>

                {/* Error Banner */}
                {error && (
                  <div className="mb-5 p-3.5 bg-red-50/90 border border-red-200/80 rounded-xl text-red-700 text-xs flex items-start gap-2.5 shadow-sm">
                    <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                    <span className="leading-relaxed">{error}</span>
                  </div>
                )}

                {/* Form */}
                <form onSubmit={handleLogin} className="space-y-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-[#2A1525] block">
                      {selectedRole === 'doctor' ? 'Select Registered Doctor' : 'Username or Phone Number'}
                    </label>
                    {selectedRole === 'doctor' ? (
                      <select
                        id="login-identifier"
                        required
                        value={identifier}
                        onChange={(e) => setIdentifier(e.target.value)}
                        className="w-full px-3.5 py-3 border border-[#C8877A]/25 focus:border-[#C8877A] rounded-xl text-xs font-semibold focus:outline-none bg-white/80 text-[#2A1525] transition-colors"
                      >
                        <option value="" disabled>
                          -- Select Doctor & Hospital --
                        </option>
                        {doctorsList.map((d) => (
                          <option key={d.id} value={d.name}>
                            {d.name} — {d.hospital_name}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <div className="relative">
                        <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-[#8A7A82]">
                          <User className="w-4 h-4" />
                        </div>
                        <input
                          id="login-identifier"
                          type="text"
                          required
                          autoComplete="username"
                          value={identifier}
                          onChange={(e) => setIdentifier(e.target.value)}
                          placeholder={
                            selectedRole === 'admin'
                              ? 'e.g. admin'
                              : 'e.g. asha143 or 9741428042'
                          }
                          className="w-full pl-10 pr-4 py-3 border border-[#C8877A]/25 focus:border-[#C8877A] rounded-xl text-sm focus:outline-none bg-white/70 placeholder:text-[#8A7A82]/50 text-[#2A1525] transition-colors"
                          autoFocus
                        />
                      </div>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-[#2A1525] block">
                      Password
                    </label>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-[#8A7A82]">
                        <Lock className="w-4 h-4" />
                      </div>
                      <input
                        id="login-password"
                        type="password"
                        required
                        autoComplete="current-password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Enter your password"
                        className="w-full pl-10 pr-4 py-3 border border-[#C8877A]/25 focus:border-[#C8877A] rounded-xl text-sm focus:outline-none bg-white/70 placeholder:text-[#8A7A82]/50 text-[#2A1525] transition-colors"
                      />
                    </div>
                  </div>

                  <button
                    id="login-submit-button"
                    type="submit"
                    disabled={loading}
                    className="w-full mt-2 bg-[#2A1525] hover:bg-[#C8877A] disabled:bg-[#C8877A]/60 text-white py-3.5 rounded-xl text-xs font-bold tracking-wider uppercase transition-all duration-300 shadow-md hover:shadow-lg hover:shadow-[#C8877A]/25 flex items-center justify-center gap-2 cursor-pointer"
                  >
                    {loading ? (
                      <>
                        <svg className="animate-spin w-4 h-4 text-white" fill="none" viewBox="0 0 24 24">
                          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                        </svg>
                        <span>Authenticating...</span>
                      </>
                    ) : (
                      <>
                        <span>Sign In as {selectedRole === 'admin' ? 'Administrator' : selectedRole === 'doctor' ? 'Doctor' : 'ASHA Worker'}</span>
                        <ArrowRight className="w-4 h-4" />
                      </>
                    )}
                  </button>
                  {selectedRole === 'doctor' && (
                    <div className="pt-2 text-center">
                      <Link
                        href="/doctor/login"
                        className="text-[11px] font-semibold text-[#C8877A] hover:underline"
                      >
                        Sign in by Doctor Name at Dedicated Doctor Portal (/doctor/login) &rarr;
                      </Link>
                    </div>
                  )}
                </form>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Footer */}
        <p className="text-center text-[10px] text-[#8A7A82]/70 mt-6 leading-relaxed">
          Kannamma Maternal Health System &bull; Phase 1 Production Baseline<br />
          Role-Based Access Control Enforced &bull; MySQL 8.0 Primary
        </p>
      </motion.div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-[#FEFAF8] text-[#8A7A82] text-xs font-mono">
          Loading authentication portal...
        </div>
      }
    >
      <LoginForm />
    </Suspense>
  );
}
