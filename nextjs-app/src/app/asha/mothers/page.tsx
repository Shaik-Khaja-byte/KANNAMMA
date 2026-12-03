'use client';

import React, { useState, useEffect, Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Search,
  MapPin,
  Phone,
  X,
  Edit3,
  Trash2,
  PlusCircle,
  AlertTriangle,
  Calendar,
  Activity,
  Loader2,
  Save
} from 'lucide-react';
import { useLanguage } from '../components/LanguageContext';
import { useOffline } from '../components/OfflineContext';
import LocationPicker from '../components/LocationPicker';
import { Mother } from '../data';

function MothersRegistryContent() {
  const { t } = useLanguage();
  const searchParams = useSearchParams();
  const { offlineMothers, loadingMothers, updateMother, deleteMother } = useOffline();

  const [searchQuery, setSearchQuery] = useState('');
  const [riskFilter, setRiskFilter] = useState<'all' | 'red' | 'yellow' | 'green'>('all');
  const [villageFilter, setVillageFilter] = useState<string>('all');
  const [selectedMother, setSelectedMother] = useState<Mother | null>(null);

  // Edit modal state
  const [editingMother, setEditingMother] = useState<Mother | null>(null);
  const [editForm, setEditForm] = useState<Record<string, string | number | null>>({});
  const [savingEdit, setSavingEdit] = useState(false);

  // Delete confirmation modal state
  const [deleteTarget, setDeleteTarget] = useState<Mother | null>(null);
  const [deleteReason, setDeleteReason] = useState('');
  const [deleting, setDeleting] = useState(false);

  // Open profile if ?select=ID is in URL
  useEffect(() => {
    const selectId = searchParams.get('select');
    if (selectId && offlineMothers.length > 0) {
      const found = offlineMothers.find((m) => m.id === selectId);
      if (found) setSelectedMother(found);
    }
  }, [searchParams, offlineMothers]);

  // Keep selectedMother synced when offlineMothers updates
  useEffect(() => {
    if (selectedMother) {
      const latest = offlineMothers.find((m) => m.id === selectedMother.id);
      if (latest) setSelectedMother(latest);
      else setSelectedMother(null);
    }
  }, [offlineMothers, selectedMother]);

  const villages = Array.from(new Set(offlineMothers.map((m) => m.village).filter(Boolean)));

  const filteredMothers = offlineMothers.filter((m) => {
    const matchesSearch =
      m.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      m.village.toLowerCase().includes(searchQuery.toLowerCase()) ||
      m.address.toLowerCase().includes(searchQuery.toLowerCase()) ||
      m.phone.includes(searchQuery);
    const matchesRisk = riskFilter === 'all' || m.riskLevel === riskFilter;
    const matchesVillage = villageFilter === 'all' || m.village === villageFilter;
    return matchesSearch && matchesRisk && matchesVillage;
  });

  const openEditModal = (m: Mother) => {
    setEditingMother(m);
    setEditForm({
      name: m.name,
      age: m.age,
      phone: m.phone,
      address: m.address,
      village: m.village,
      district: m.district,
      latitude: m.latitude ?? null,
      longitude: m.longitude ?? null,
      week: m.week,
      bp: m.bp || '120/80',
      hb_level: m.hbLevel,
      risk_level: m.riskLevel,
      next_anc: m.nextANC || '',
      ifa_tablets_given: m.ifaTabletsGiven ?? 0,
      tt_doses: m.ttDoses ?? 0,
      anc_visits_completed: m.ancVisitsCompleted ?? 0,
    });
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingMother) return;
    setSavingEdit(true);
    try {
      const updated = await updateMother(editingMother.id, editForm);
      setSelectedMother(updated);
      setEditingMother(null);
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Failed to update mother');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteMother(deleteTarget.id, deleteReason.trim() || 'Removed by ASHA worker');
      if (selectedMother?.id === deleteTarget.id) {
        setSelectedMother(null);
      }
      setDeleteTarget(null);
      setDeleteReason('');
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Failed to delete mother');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* ── SEARCH & FILTER HEADER ── */}
      <div className="bg-white border border-[#C8877A]/15 rounded-3xl p-4 lg:p-6 shadow-[0_8px_30px_rgba(42,21,37,0.03)] flex flex-col md:flex-row gap-4 items-center justify-between">
        <div className="relative w-full md:w-96">
          <Search className="w-4 h-4 text-[#8A7A82] absolute left-4 top-3.5" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by mother name, village, address, or phone..."
            className="w-full pl-11 pr-4 py-2.5 bg-[#FEFAF8] border border-[#C8877A]/20 rounded-xl text-sm focus:outline-none focus:border-[#C8877A]"
          />
        </div>

        <div className="flex flex-wrap gap-2 w-full md:w-auto items-center">
          {(['all', 'red', 'yellow', 'green'] as const).map((r) => (
            <button
              key={r}
              onClick={() => setRiskFilter(r)}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold capitalize transition-all cursor-pointer ${
                riskFilter === r
                  ? 'bg-[#2A1525] text-white'
                  : 'bg-[#F5E8E6]/50 text-[#2A1525] hover:bg-[#F5E8E6]'
              }`}
            >
              {r === 'all' ? `All (${offlineMothers.length})` : r === 'red' ? 'High Risk' : r === 'yellow' ? 'Moderate' : 'Normal'}
            </button>
          ))}

          <select
            value={villageFilter}
            onChange={(e) => setVillageFilter(e.target.value)}
            className="px-3 py-1.5 rounded-full text-xs font-semibold bg-[#FEFAF8] border border-[#C8877A]/25 text-[#2A1525] focus:outline-none"
          >
            <option value="all">All Villages</option>
            {villages.map((v) => (
              <option key={v} value={v}>
                {v}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* ── MOTHERS GRID ── */}
      {loadingMothers ? (
        <div className="py-16 flex items-center justify-center gap-2 text-sm text-[#8A7A82]">
          <Loader2 className="w-5 h-5 animate-spin text-[#C8877A]" />
          <span>Loading mothers registry from MySQL...</span>
        </div>
      ) : filteredMothers.length === 0 ? (
        <div className="bg-white border border-[#C8877A]/15 rounded-3xl p-12 text-center">
          <p className="text-sm text-[#8A7A82] mb-3">No mothers match your current filters.</p>
          <Link
            href="/asha/add-mother"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#C8877A] text-white text-xs font-semibold"
          >
            <PlusCircle className="w-4 h-4" /> Register Mother
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredMothers.map((mother) => (
            <motion.div
              key={mother.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="bg-white border border-[#C8877A]/15 rounded-3xl p-5 shadow-[0_8px_30px_rgba(42,21,37,0.03)] hover:shadow-md transition-all flex flex-col justify-between"
            >
              <div>
                <div className="flex justify-between items-start mb-3">
                  <div
                    onClick={() => setSelectedMother(mother)}
                    className="flex items-center gap-3 cursor-pointer"
                  >
                    <div
                      className={`w-11 h-11 rounded-full flex items-center justify-center font-bold text-sm ${
                        mother.riskLevel === 'red'
                          ? 'bg-red-100 text-red-700'
                          : mother.riskLevel === 'yellow'
                          ? 'bg-amber-100 text-amber-700'
                          : 'bg-emerald-100 text-emerald-700'
                      }`}
                    >
                      {mother.name.charAt(0)}
                    </div>
                    <div>
                      <h3 className="font-serif font-bold text-base text-[#2A1525] hover:text-[#C8877A] transition-colors">
                        {mother.name}
                      </h3>
                      <p className="text-[11px] text-[#8A7A82]">
                        Age {mother.age} • Week {mother.week} • {mother.bloodGroup}
                      </p>
                    </div>
                  </div>

                  <span
                    className={`text-[10px] font-bold px-2.5 py-1 rounded-full uppercase ${
                      mother.riskLevel === 'red'
                        ? 'bg-red-100 text-red-700'
                        : mother.riskLevel === 'yellow'
                        ? 'bg-amber-100 text-amber-700'
                        : 'bg-emerald-100 text-emerald-700'
                    }`}
                  >
                    {mother.riskLevel === 'red'
                      ? 'High Risk'
                      : mother.riskLevel === 'yellow'
                      ? 'Moderate'
                      : 'Normal'}
                  </span>
                </div>

                <div className="space-y-1.5 text-xs text-[#2A1525]/80 mb-4">
                  <div className="flex items-center gap-2">
                    <MapPin className="w-3.5 h-3.5 text-[#C8877A] shrink-0" />
                    <span className="truncate">
                      {mother.village || 'Village N/A'}
                      {mother.address ? ` — ${mother.address}` : ''}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Phone className="w-3.5 h-3.5 text-[#C8877A] shrink-0" />
                    <span>{mother.phone || 'No phone recorded'}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Calendar className="w-3.5 h-3.5 text-[#C8877A] shrink-0" />
                    <span>
                      Next ANC: {mother.nextANC || 'Not scheduled'} •{' '}
                      <strong className="text-[#2A1525]">
                        ANC {mother.ancVisitsCompleted ?? 0}/4
                      </strong>
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Activity className="w-3.5 h-3.5 text-[#C8877A] shrink-0" />
                    <span className={mother.assignedDoctor ? 'text-emerald-700 font-semibold' : 'text-[#8A7A82]'}>
                      {mother.assignedDoctor ? `Assigned: ${mother.assignedDoctor}` : 'Doctor: Unassigned'}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2 bg-[#FEFAF8] border border-[#C8877A]/10 rounded-2xl p-2.5 text-center mb-4">
                  <div>
                    <p className="text-[10px] text-[#8A7A82]">BP</p>
                    <p className="text-xs font-mono font-bold text-[#2A1525]">{mother.bp || '120/80'}</p>
                  </div>
                  <div>
                    <p className="text-[10px] text-[#8A7A82]">Hb</p>
                    <p className="text-xs font-mono font-bold text-[#2A1525]">{mother.hbLevel} g/dL</p>
                  </div>
                  <div>
                    <p className="text-[10px] text-[#8A7A82]">IFA / ANC (4)</p>
                    <p className="text-xs font-mono font-bold text-[#2A1525]">
                      {mother.ifaTabletsGiven ?? 0} / {mother.ancVisitsCompleted ?? 0}
                    </p>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 pt-3 border-t border-[#C8877A]/10">
                <button
                  onClick={() => setSelectedMother(mother)}
                  className="flex-1 py-2 rounded-xl bg-[#F5E8E6]/60 hover:bg-[#F5E8E6] text-[#2A1525] text-xs font-semibold transition-all cursor-pointer"
                >
                  View Profile
                </button>
                <button
                  onClick={() => openEditModal(mother)}
                  title="Edit mother"
                  className="p-2 rounded-xl border border-[#C8877A]/20 text-[#2A1525] hover:bg-[#FEFAF8] transition-all cursor-pointer"
                >
                  <Edit3 className="w-4 h-4" />
                </button>
                <button
                  onClick={() => setDeleteTarget(mother)}
                  title="Remove mother"
                  className="p-2 rounded-xl border border-red-200 text-red-600 hover:bg-red-50 transition-all cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </motion.div>
          ))}
        </div>
      )}

      {/* ── SLIDE-OVER PROFILE PANEL ── */}
      <AnimatePresence>
        {selectedMother && (
          <div className="fixed inset-0 z-50 flex justify-end bg-[#2A1525]/40 backdrop-blur-sm">
            <motion.div
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              className="w-full max-w-xl bg-[#FEFAF8] h-full overflow-y-auto p-6 lg:p-8 shadow-2xl border-l border-[#C8877A]/20"
            >
              <div className="flex justify-between items-start mb-6">
                <div>
                  <h2 className="font-serif text-2xl font-bold text-[#2A1525]">{selectedMother.name}</h2>
                  <p className="text-xs text-[#8A7A82]">
                    Age {selectedMother.age} • Week {selectedMother.week} • {selectedMother.village}
                  </p>
                </div>
                <button
                  onClick={() => setSelectedMother(null)}
                  className="p-2 rounded-full bg-white border border-[#C8877A]/20 text-[#2A1525] hover:bg-[#F5E8E6] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-4">
                <div className="bg-white rounded-2xl p-4 border border-[#C8877A]/15">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-[#8A7A82] mb-2 flex items-center gap-1.5">
                    <Activity className="w-3.5 h-3.5 text-[#C8877A]" /> Clinical & RMNCH+A Status
                  </h4>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
                    <div>
                      <span className="text-[#8A7A82] block">Blood Pressure</span>
                      <span className="font-mono font-bold">{selectedMother.bp || '120/80'}</span>
                    </div>
                    <div>
                      <span className="text-[#8A7A82] block">Hemoglobin</span>
                      <span className="font-mono font-bold">{selectedMother.hbLevel} g/dL</span>
                    </div>
                    <div>
                      <span className="text-[#8A7A82] block">Blood Group</span>
                      <span className="font-mono font-bold">{selectedMother.bloodGroup}</span>
                    </div>
                    <div>
                      <span className="text-[#8A7A82] block">LMP / EDD</span>
                      <span className="font-mono font-bold">
                        {selectedMother.lmp || '—'} / {selectedMother.edd || '—'}
                      </span>
                    </div>
                    <div>
                      <span className="text-[#8A7A82] block">IFA Tablets</span>
                      <span className="font-mono font-bold">{selectedMother.ifaTabletsGiven ?? 0} / 180</span>
                    </div>
                    <div>
                      <span className="text-[#8A7A82] block">TT Doses / ANC</span>
                      <span className="font-mono font-bold">
                        {selectedMother.ttDoses ?? 0} TT • {selectedMother.ancVisitsCompleted ?? 0}/4 ANC
                      </span>
                    </div>
                  </div>
                </div>

                <div className="bg-white rounded-2xl p-4 border border-[#C8877A]/15 text-xs space-y-2">
                  <h4 className="font-bold uppercase tracking-wider text-[#8A7A82]">Address & Coordinates</h4>
                  <p>{selectedMother.address || 'No street address recorded'}</p>
                  <p className="text-[#8A7A82]">
                    Village: {selectedMother.village || '—'} • Sub-Center: {selectedMother.subCenter || '—'} • District: {selectedMother.district}
                  </p>
                  {selectedMother.latitude != null && selectedMother.longitude != null && (
                    <p className="font-mono text-[11px] text-[#C8877A]">
                      GPS: {selectedMother.latitude.toFixed(5)}, {selectedMother.longitude.toFixed(5)}
                    </p>
                  )}
                </div>

                <div className="bg-white rounded-2xl p-4 border border-[#C8877A]/15 text-xs space-y-1.5">
                  <h4 className="font-bold uppercase tracking-wider text-[#8A7A82]">Risk Assessment</h4>
                  <p className="text-[#2A1525]">{selectedMother.aiRiskExplanation || 'No risk notes recorded.'}</p>
                  {selectedMother.existingConditions && selectedMother.existingConditions !== 'None' && (
                    <p className="text-amber-700 font-medium">
                      Existing Conditions: {selectedMother.existingConditions}
                    </p>
                  )}
                </div>

                <div className="flex gap-3 pt-2">
                  <Link
                    href={`/asha/appoint-doctor?motherId=${selectedMother.id}`}
                    className="flex-1 py-2.5 rounded-xl bg-[#C8877A] text-white text-xs font-semibold flex items-center justify-center gap-1.5"
                  >
                    Appoint Doctor
                  </Link>
                  <button
                    onClick={() => openEditModal(selectedMother)}
                    className="flex-1 py-2.5 rounded-xl bg-[#2A1525] text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5" /> Edit Details
                  </button>
                  <button
                    onClick={() => setDeleteTarget(selectedMother)}
                    className="px-4 py-2.5 rounded-xl bg-red-50 text-red-600 border border-red-200 text-xs font-semibold flex items-center gap-1.5 cursor-pointer hover:bg-red-100"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Remove Mother
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ── EDIT MOTHER MODAL ── */}
      {editingMother && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#2A1525]/50 backdrop-blur-sm p-4">
          <form
            onSubmit={handleSaveEdit}
            className="bg-white rounded-3xl p-6 w-full max-w-2xl max-h-[90vh] overflow-y-auto shadow-2xl space-y-4"
          >
            <div className="flex justify-between items-center">
              <h3 className="font-serif text-xl font-bold text-[#2A1525]">
                Edit Mother — {editingMother.name}
              </h3>
              <button
                type="button"
                onClick={() => setEditingMother(null)}
                className="p-2 rounded-full hover:bg-[#F5E8E6]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <label className="space-y-1">
                <span className="font-semibold text-[#8A7A82]">Name</span>
                <input
                  type="text"
                  required
                  value={String(editForm.name || '')}
                  onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-[#C8877A]/20"
                />
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-[#8A7A82]">Phone</span>
                <input
                  type="text"
                  value={String(editForm.phone || '')}
                  onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-[#C8877A]/20"
                />
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-[#8A7A82]">BP (mmHg)</span>
                <input
                  type="text"
                  value={String(editForm.bp || '')}
                  onChange={(e) => setEditForm({ ...editForm, bp: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-[#C8877A]/20"
                />
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-[#8A7A82]">Hemoglobin (g/dL)</span>
                <input
                  type="number"
                  step="0.1"
                  value={Number(editForm.hb_level || 11)}
                  onChange={(e) => setEditForm({ ...editForm, hb_level: Number(e.target.value) })}
                  className="w-full px-3 py-2 rounded-xl border border-[#C8877A]/20"
                />
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-[#8A7A82]">Risk Level</span>
                <select
                  value={String(editForm.risk_level || 'green')}
                  onChange={(e) => setEditForm({ ...editForm, risk_level: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-[#C8877A]/20"
                >
                  <option value="green">Green (Normal)</option>
                  <option value="yellow">Yellow (Moderate Risk)</option>
                  <option value="red">Red (High Risk)</option>
                </select>
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-[#8A7A82]">Next ANC Date</span>
                <input
                  type="date"
                  value={String(editForm.next_anc || '')}
                  onChange={(e) => setEditForm({ ...editForm, next_anc: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-[#C8877A]/20"
                />
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-[#8A7A82]">IFA Tablets Given</span>
                <input
                  type="number"
                  value={Number(editForm.ifa_tablets_given || 0)}
                  onChange={(e) =>
                    setEditForm({ ...editForm, ifa_tablets_given: Number(e.target.value) })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-[#C8877A]/20"
                />
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-[#8A7A82]">ANC Visits Completed</span>
                <input
                  type="number"
                  value={Number(editForm.anc_visits_completed || 0)}
                  onChange={(e) =>
                    setEditForm({ ...editForm, anc_visits_completed: Number(e.target.value) })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-[#C8877A]/20"
                />
              </label>
            </div>

            <div>
              <p className="text-xs font-semibold text-[#8A7A82] mb-1.5">Location & Address</p>
              <LocationPicker
                address={String(editForm.address || '')}
                village={String(editForm.village || '')}
                district={String(editForm.district || 'Bengaluru Rural')}
                latitude={editForm.latitude != null ? Number(editForm.latitude) : null}
                longitude={editForm.longitude != null ? Number(editForm.longitude) : null}
                onChange={(loc) =>
                  setEditForm({
                    ...editForm,
                    address: loc.address,
                    village: loc.village,
                    district: loc.district,
                    latitude: loc.latitude,
                    longitude: loc.longitude,
                  })
                }
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingMother(null)}
                className="px-4 py-2 rounded-xl border border-[#C8877A]/20 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingEdit}
                className="px-5 py-2 rounded-xl bg-[#C8877A] text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                {savingEdit ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ── DELETE CONFIRMATION MODAL WITH AUDIT NOTE ── */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#2A1525]/50 backdrop-blur-sm p-4">
          <div className="bg-white rounded-3xl p-6 w-full max-w-md shadow-2xl space-y-4">
            <div className="flex items-center gap-3 text-red-600">
              <div className="w-10 h-10 rounded-full bg-red-100 flex items-center justify-center">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-serif text-lg font-bold text-[#2A1525]">Remove Mother Record</h3>
                <p className="text-xs text-[#8A7A82]">
                  Removes {deleteTarget.name} from MySQL, lists, KPIs, and the live map.
                </p>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-[#2A1525]">
                Audit Note / Reason (recorded in ASHA audit log)
              </label>
              <input
                type="text"
                value={deleteReason}
                onChange={(e) => setDeleteReason(e.target.value)}
                placeholder="e.g. Delivered & transferred, Duplicate record, Migrated..."
                className="w-full px-3 py-2.5 rounded-xl border border-[#C8877A]/25 text-xs focus:outline-none focus:border-red-400"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  setDeleteTarget(null);
                  setDeleteReason('');
                }}
                className="px-4 py-2 rounded-xl border border-[#C8877A]/20 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                disabled={deleting}
                className="px-5 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
              >
                {deleting ? 'Removing...' : 'Confirm Remove'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function MothersRegistryPage() {
  return (
    <Suspense fallback={<div className="py-12 text-center text-xs text-[#8A7A82]">Loading mothers registry...</div>}>
      <MothersRegistryContent />
    </Suspense>
  );
}
