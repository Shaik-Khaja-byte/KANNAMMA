'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import {
  ShieldCheck,
  UserPlus,
  Users,
  Stethoscope,
  HeartHandshake,
  LogOut,
  Power,
  RefreshCw,
  AlertCircle,
  CheckCircle2,
  Lock,
} from 'lucide-react';

interface StaffUser {
  id: number;
  username: string;
  phone: string | null;
  name: string;
  role: 'asha' | 'doctor' | 'anc';
  worker_id: string | null;
  license_number: string | null;
  facility_code: string | null;
  status: 'active' | 'disabled';
  must_change_password: boolean;
  created_at: string;
}

export default function AdminDashboardPage() {
  const router = useRouter();
  const [staff, setStaff] = useState<StaffUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<number | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // New staff form state
  const [formData, setFormData] = useState({
    name: '',
    role: 'asha' as 'asha' | 'doctor',
    username: '',
    phone: '',
    workerId: '',
    licenseNumber: '',
    password: '',
  });
  const [formSubmitting, setFormSubmitting] = useState(false);

  const fetchStaff = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/staff');
      if (res.status === 401 || res.status === 403) {
        router.push('/login');
        return;
      }
      if (res.status === 428) {
        router.push('/change-password');
        return;
      }
      const data = await res.json();
      if (res.ok) {
        setStaff(data.staff || []);
      } else {
        setError(data.error || 'Failed to load staff accounts');
      }
    } catch (err) {
      console.error('Error fetching staff accounts:', err);
      setError('Network error while retrieving staff accounts');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStaff();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleCreateStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setFormSubmitting(true);

    try {
      const res = await fetch('/api/admin/staff', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data.error || 'Failed to create staff account');
        setFormSubmitting(false);
        return;
      }

      setSuccess(data.message || 'Staff account created successfully!');
      setFormData({
        name: '',
        role: 'asha',
        username: '',
        phone: '',
        workerId: '',
        licenseNumber: '',
        password: '',
      });
      setFormOpen(false);
      fetchStaff();
    } catch (err) {
      console.error('Create staff error:', err);
      setError('Network error while creating staff account');
    } finally {
      setFormSubmitting(false);
    }
  };

  const handleToggleStatus = async (user: StaffUser) => {
    const nextStatus = user.status === 'active' ? 'disabled' : 'active';
    const confirmMessage = user.status === 'active'
      ? `Are you sure you want to disable ${user.name}'s account? This will immediately revoke their access and terminate active sessions.`
      : `Re-activate ${user.name}'s account?`;

    if (!window.confirm(confirmMessage)) return;

    setActionLoading(user.id);
    setError(null);

    try {
      const res = await fetch('/api/admin/staff', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: user.id, status: nextStatus }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Failed to update status');
      } else {
        setSuccess(`Account for ${user.name} is now ${nextStatus}.`);
        fetchStaff();
      }
    } catch (err) {
      console.error('Toggle status error:', err);
      setError('Network error while modifying status');
    } finally {
      setActionLoading(null);
    }
  };

  const handleLogout = async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
    } finally {
      router.push('/login');
    }
  };

  const ashaCount = staff.filter((s) => s.role === 'asha').length;
  const doctorCount = staff.filter((s) => s.role === 'doctor').length;
  const activeCount = staff.filter((s) => s.status === 'active').length;
  const disabledCount = staff.filter((s) => s.status === 'disabled').length;

  return (
    <div className="min-h-screen flex flex-col">
      {/* ── TOP ADMINISTRATIVE HEADER ── */}
      <header className="bg-[#1C0B18] text-white border-b border-[#C8877A]/20 px-6 py-4 sticky top-0 z-30 shadow-md">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-[#C8877A] to-[#D8A48F] flex items-center justify-center font-serif text-lg font-bold text-white shadow-md">
              K
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="font-serif text-xl font-medium tracking-wide">
                  Kann<span className="text-[#C8877A]">amma</span>
                </h1>
                <span className="text-[10px] uppercase font-mono tracking-wider px-2 py-0.5 rounded-full bg-rose-500/20 text-rose-300 border border-rose-500/30">
                  Admin OS
                </span>
              </div>
              <p className="text-[11px] text-[#FEFAF8]/60 font-sans">
                Staff Identity & Access Management (MySQL 8.0)
              </p>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <div className="hidden sm:flex flex-col text-right">
              <span className="text-xs font-semibold text-[#FEFAF8]">
                System Administrator
              </span>
              <span className="text-[10px] text-emerald-400 font-mono flex items-center justify-end gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                Active Session
              </span>
            </div>

            <button
              id="admin-logout-btn"
              onClick={handleLogout}
              className="flex items-center gap-1.5 px-3.5 py-2 bg-white/10 hover:bg-rose-500/20 text-white hover:text-rose-200 border border-white/10 hover:border-rose-500/40 rounded-xl text-xs font-medium transition-all cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Logout</span>
            </button>
          </div>
        </div>
      </header>

      {/* ── MAIN CONTENT WORKSPACE ── */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-4 md:p-8 space-y-6">
        {/* Banner Alerts */}
        {error && (
          <div className="p-4 bg-red-50 border border-red-200 rounded-2xl text-red-700 text-xs flex items-start gap-3 shadow-sm">
            <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
            <div className="flex-1 font-medium">{error}</div>
            <button onClick={() => setError(null)} className="text-red-500 hover:text-red-700 text-xs">✕</button>
          </div>
        )}

        {success && (
          <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-2xl text-emerald-800 text-xs flex items-start gap-3 shadow-sm">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
            <div className="flex-1 font-medium">{success}</div>
            <button onClick={() => setSuccess(null)} className="text-emerald-500 hover:text-emerald-700 text-xs">✕</button>
          </div>
        )}

        {/* ── SUMMARY STATS BAR ── */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="bg-white p-5 rounded-2xl border border-[#C8877A]/15 shadow-sm">
            <div className="flex items-center justify-between text-[#8A7A82] mb-2">
              <span className="text-xs uppercase font-bold tracking-wider">Total Staff</span>
              <Users className="w-4 h-4 text-[#2A1525]" />
            </div>
            <p className="text-2xl font-serif font-bold text-[#2A1525]">{staff.length}</p>
            <p className="text-[10px] text-[#8A7A82] mt-1 font-mono">{activeCount} active &bull; {disabledCount} disabled</p>
          </div>

          <div className="bg-white p-5 rounded-2xl border border-[#C8877A]/15 shadow-sm">
            <div className="flex items-center justify-between text-[#8A7A82] mb-2">
              <span className="text-xs uppercase font-bold tracking-wider">ASHA Workers</span>
              <HeartHandshake className="w-4 h-4 text-[#C8877A]" />
            </div>
            <p className="text-2xl font-serif font-bold text-[#2A1525]">{ashaCount}</p>
            <p className="text-[10px] text-[#8A7A82] mt-1 font-sans">Field Healthcare Coordinators</p>
          </div>

          <div className="bg-white p-5 rounded-2xl border border-[#C8877A]/15 shadow-sm">
            <div className="flex items-center justify-between text-[#8A7A82] mb-2">
              <span className="text-xs uppercase font-bold tracking-wider">Doctors</span>
              <Stethoscope className="w-4 h-4 text-purple-600" />
            </div>
            <p className="text-2xl font-serif font-bold text-[#2A1525]">{doctorCount}</p>
            <p className="text-[10px] text-[#8A7A82] mt-1 font-sans">Specialists & OB-GYNs</p>
          </div>

          <div className="bg-white p-5 rounded-2xl border border-[#C8877A]/15 shadow-sm">
            <div className="flex items-center justify-between text-[#8A7A82] mb-2">
              <span className="text-xs uppercase font-bold tracking-wider">Security State</span>
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
            </div>
            <p className="text-lg font-serif font-bold text-emerald-700">RBAC Active</p>
            <p className="text-[10px] text-[#8A7A82] mt-1 font-mono">Bcrypt &bull; MySQL Sessions</p>
          </div>
        </div>

        {/* ── ACTION HEADER ── */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2">
          <div>
            <h2 className="font-serif text-2xl font-medium text-[#2A1525]">
              Staff Account Management
            </h2>
            <p className="text-xs text-[#8A7A82]">
              Create, review, and manage credentials for verified healthcare providers.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={fetchStaff}
              disabled={loading}
              className="p-2.5 bg-white border border-[#C8877A]/20 hover:bg-[#FEFAF8] text-[#2A1525] rounded-xl text-xs transition-colors cursor-pointer"
              title="Refresh staff records"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <button
              id="open-create-staff-btn"
              onClick={() => setFormOpen(!formOpen)}
              className="flex items-center gap-2 px-4 py-2.5 bg-[#2A1525] hover:bg-[#C8877A] text-white rounded-xl text-xs font-bold tracking-wider uppercase transition-all shadow-md cursor-pointer"
            >
              <UserPlus className="w-4 h-4" />
              <span>{formOpen ? 'Cancel' : 'Create Staff Account'}</span>
            </button>
          </div>
        </div>

        {/* ── CREATE STAFF FORM MODAL/DRAWER ── */}
        {formOpen && (
          <div className="bg-white border border-[#C8877A]/25 rounded-2xl p-6 shadow-lg animate-in slide-in-from-top-4 duration-300">
            <div className="flex items-center gap-2 mb-4 pb-3 border-b border-[#C8877A]/15">
              <UserPlus className="w-5 h-5 text-[#C8877A]" />
              <h3 className="font-serif text-lg font-semibold text-[#2A1525]">
                Provision New Healthcare Account
              </h3>
            </div>

            <form onSubmit={handleCreateStaff} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Role selection */}
                <div className="space-y-1">
                  <label className="text-xs font-bold text-[#2A1525]">Account Role *</label>
                  <select
                    id="staff-role-select"
                    value={formData.role}
                    onChange={(e) => setFormData({ ...formData, role: e.target.value as 'asha' | 'doctor' })}
                    className="w-full px-3.5 py-2.5 border border-[#C8877A]/30 rounded-xl text-sm bg-white focus:outline-none focus:border-[#C8877A]"
                  >
                    <option value="asha">👩‍⚕️ ASHA Worker</option>
                    <option value="doctor">🩺 Doctor / Specialist</option>
                  </select>
                </div>

                {/* Full Name */}
                <div className="space-y-1">
                  <label className="text-xs font-bold text-[#2A1525]">Full Name *</label>
                  <input
                    id="staff-name-input"
                    type="text"
                    required
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    placeholder={formData.role === 'doctor' ? 'Dr. Lakshmi K' : 'Radha Gowda'}
                    className="w-full px-3.5 py-2.5 border border-[#C8877A]/30 rounded-xl text-sm bg-white focus:outline-none focus:border-[#C8877A]"
                  />
                </div>

                {/* Username */}
                <div className="space-y-1">
                  <label className="text-xs font-bold text-[#2A1525]">Username (for login) *</label>
                  <input
                    id="staff-username-input"
                    type="text"
                    required
                    value={formData.username}
                    onChange={(e) => setFormData({ ...formData, username: e.target.value })}
                    placeholder={formData.role === 'doctor' ? 'dr.lakshmi' : 'asha.radha'}
                    className="w-full px-3.5 py-2.5 border border-[#C8877A]/30 rounded-xl text-sm bg-white font-mono focus:outline-none focus:border-[#C8877A]"
                  />
                </div>

                {/* Phone number */}
                <div className="space-y-1">
                  <label className="text-xs font-bold text-[#2A1525]">Mobile Number</label>
                  <input
                    id="staff-phone-input"
                    type="tel"
                    value={formData.phone}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    placeholder="9845011223"
                    className="w-full px-3.5 py-2.5 border border-[#C8877A]/30 rounded-xl text-sm bg-white font-mono focus:outline-none focus:border-[#C8877A]"
                  />
                </div>

                {/* Worker ID or Medical License */}
                {formData.role === 'asha' ? (
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-[#2A1525]">ASHA Worker ID</label>
                    <input
                      id="staff-workerid-input"
                      type="text"
                      value={formData.workerId}
                      onChange={(e) => setFormData({ ...formData, workerId: e.target.value })}
                      placeholder="ASHA-KA-042"
                      className="w-full px-3.5 py-2.5 border border-[#C8877A]/30 rounded-xl text-sm bg-white font-mono focus:outline-none focus:border-[#C8877A]"
                    />
                  </div>
                ) : (
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-[#2A1525]">Medical License Number</label>
                    <input
                      id="staff-license-input"
                      type="text"
                      value={formData.licenseNumber}
                      onChange={(e) => setFormData({ ...formData, licenseNumber: e.target.value })}
                      placeholder="KMC-44910"
                      className="w-full px-3.5 py-2.5 border border-[#C8877A]/30 rounded-xl text-sm bg-white font-mono focus:outline-none focus:border-[#C8877A]"
                    />
                  </div>
                )}

                {/* Initial Temporary Password */}
                <div className="space-y-1">
                  <label className="text-xs font-bold text-[#2A1525]">Initial Temporary Password (min 8 chars) *</label>
                  <input
                    id="staff-password-input"
                    type="password"
                    required
                    value={formData.password}
                    onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                    placeholder="Set temporary password"
                    className="w-full px-3.5 py-2.5 border border-[#C8877A]/30 rounded-xl text-sm bg-white focus:outline-none focus:border-[#C8877A]"
                  />
                  <p className="text-[10px] text-[#8A7A82]">
                    User will be required to change this password on their first login.
                  </p>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-[#C8877A]/15">
                <button
                  type="button"
                  onClick={() => setFormOpen(false)}
                  className="px-4 py-2 border border-gray-300 text-gray-700 rounded-xl text-xs font-bold hover:bg-gray-50 transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  id="submit-create-staff-btn"
                  type="submit"
                  disabled={formSubmitting}
                  className="px-6 py-2 bg-[#2A1525] hover:bg-[#C8877A] text-white rounded-xl text-xs font-bold uppercase tracking-wider transition-all shadow-md cursor-pointer disabled:opacity-50"
                >
                  {formSubmitting ? 'Creating...' : 'Provision Account'}
                </button>
              </div>
            </form>
          </div>
        )}

        {/* ── STAFF ACCOUNTS TABLE ── */}
        <div className="bg-white border border-[#C8877A]/15 rounded-2xl shadow-sm overflow-hidden">
          <div className="p-4 border-b border-[#C8877A]/10 flex items-center justify-between">
            <h3 className="font-serif text-base font-semibold text-[#2A1525]">
              Active Staff Directory
            </h3>
            <span className="text-xs text-[#8A7A82] font-mono">
              {staff.length} registered healthcare workers
            </span>
          </div>

          {loading ? (
            <div className="p-12 text-center text-[#8A7A82] text-xs">
              <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-[#C8877A]" />
              <span>Loading staff directory from MySQL...</span>
            </div>
          ) : staff.length === 0 ? (
            <div className="p-12 text-center text-[#8A7A82] text-xs space-y-2">
              <Users className="w-8 h-8 mx-auto text-[#C8877A]/40" />
              <p className="font-medium text-[#2A1525]">No staff accounts created yet.</p>
              <p>Click &ldquo;Create Staff Account&rdquo; above to provision your first ASHA worker or doctor.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#FEFAF8] text-[#8A7A82] uppercase text-[10px] tracking-wider border-b border-[#C8877A]/10">
                  <tr>
                    <th className="py-3.5 px-4">Name</th>
                    <th className="py-3.5 px-4">Role</th>
                    <th className="py-3.5 px-4">Username</th>
                    <th className="py-3.5 px-4">Identifier / License</th>
                    <th className="py-3.5 px-4">Status</th>
                    <th className="py-3.5 px-4">First-Login Setup</th>
                    <th className="py-3.5 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#C8877A]/10">
                  {staff.map((member) => (
                    <tr key={member.id} className="hover:bg-[#FEFAF8]/60 transition-colors">
                      <td className="py-3.5 px-4 font-medium text-[#2A1525]">
                        <div className="flex items-center gap-2">
                          <div className={`w-7 h-7 rounded-lg flex items-center justify-center font-bold text-xs ${
                            member.role === 'doctor'
                              ? 'bg-purple-100 text-purple-800'
                              : member.role === 'asha'
                              ? 'bg-rose-100 text-[#2A1525]'
                              : 'bg-emerald-100 text-emerald-800'
                          }`}>
                            {member.name.charAt(0)}
                          </div>
                          <span>{member.name}</span>
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold tracking-wider uppercase ${
                          member.role === 'doctor'
                            ? 'bg-purple-100 text-purple-700 border border-purple-200'
                            : member.role === 'asha'
                            ? 'bg-rose-100 text-rose-800 border border-rose-200'
                            : 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                        }`}>
                          {member.role === 'doctor' ? 'Doctor' : member.role === 'asha' ? 'ASHA Worker' : 'ANC Coordinator'}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 font-mono text-[#2A1525]">
                        {member.username}
                      </td>
                      <td className="py-3.5 px-4 font-mono text-[#8A7A82]">
                        {member.worker_id || member.license_number || member.facility_code || '—'}
                      </td>
                      <td className="py-3.5 px-4">
                        <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                          member.status === 'active'
                            ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                            : 'bg-red-100 text-red-800 border border-red-200'
                        }`}>
                          <span className={`w-1.5 h-1.5 rounded-full ${member.status === 'active' ? 'bg-emerald-500' : 'bg-red-500'}`} />
                          {member.status}
                        </span>
                      </td>
                      <td className="py-3.5 px-4">
                        {member.must_change_password ? (
                          <span className="inline-flex items-center gap-1 text-[11px] text-amber-700 font-medium">
                            <Lock className="w-3 h-3" />
                            <span>Pending Change</span>
                          </span>
                        ) : (
                          <span className="text-[11px] text-emerald-700 font-medium">
                            Completed
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <button
                          onClick={() => handleToggleStatus(member)}
                          disabled={actionLoading === member.id}
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                            member.status === 'active'
                              ? 'bg-red-50 hover:bg-red-100 text-red-700 border border-red-200'
                              : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200'
                          }`}
                        >
                          <Power className="w-3 h-3" />
                          <span>{member.status === 'active' ? 'Disable' : 'Enable'}</span>
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
