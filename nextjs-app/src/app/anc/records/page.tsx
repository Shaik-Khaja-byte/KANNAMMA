'use client';

import React, { useState, useEffect } from 'react';
import { 
  Database, RefreshCw, Users, Heart, Calendar, FileText, 
  Stethoscope, Activity, MessageSquare, CheckCircle, BookOpen, 
  Search, HardDrive, ShieldCheck, ClipboardCheck, UserCheck
} from 'lucide-react';

interface AdminStats {
  counts: {
    users: number;
    mothers: number;
    anc_checkups?: number;
    doctors?: number;
    appointments: number;
    prescriptions: number;
    consultations: number;
    reports: number;
    referrals: number;
    messages: number;
    check_ins: number;
    journal_entries: number;
  };
  tables: Record<string, Record<string, unknown>[]>;
}

export default function DatabaseRecordsPage() {
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<string>('mothers');
  const [searchQuery, setSearchQuery] = useState('');
  const [lastRefreshed, setLastRefreshed] = useState<string>('');

  const fetchRecords = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/anc/records', { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        setStats(data);
        setLastRefreshed(new Date().toLocaleTimeString());
      } else {
        const errData = await res.json().catch(() => ({}));
        setErrorMsg(errData.error || `Failed to query database (${res.status})`);
      }
    } catch (err) {
      console.error('Failed to fetch DB records:', err);
      setErrorMsg('Network error querying MySQL database records');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRecords();
  }, []);

  const tableTabs = [
    { id: 'mothers', label: 'Mothers', icon: Heart, count: stats?.counts?.mothers || 0 },
    { id: 'anc_checkups', label: 'ANC Checkups', icon: ClipboardCheck, count: stats?.counts?.anc_checkups || 0 },
    { id: 'doctors', label: 'Doctors', icon: UserCheck, count: stats?.counts?.doctors || 0 },
    { id: 'users', label: 'Users', icon: Users, count: stats?.counts?.users || 0 },
    { id: 'appointments', label: 'Appointments', icon: Calendar, count: stats?.counts?.appointments || 0 },
    { id: 'prescriptions', label: 'Prescriptions', icon: FileText, count: stats?.counts?.prescriptions || 0 },
    { id: 'consultations', label: 'Consultations', icon: Stethoscope, count: stats?.counts?.consultations || 0 },
    { id: 'reports', label: 'Reports', icon: FileText, count: stats?.counts?.reports || 0 },
    { id: 'referrals', label: 'Referrals', icon: Activity, count: stats?.counts?.referrals || 0 },
    { id: 'messages', label: 'Messages', icon: MessageSquare, count: stats?.counts?.messages || 0 },
    { id: 'check_ins', label: 'Check-ins', icon: CheckCircle, count: stats?.counts?.check_ins || 0 },
    { id: 'journal_entries', label: 'Journal', icon: BookOpen, count: stats?.counts?.journal_entries || 0 },
  ];

  const currentTableData = stats?.tables?.[activeTab] || [];
  const filteredData = currentTableData.filter(row => {
    if (!searchQuery) return true;
    return Object.values(row).some(val => 
      String(val).toLowerCase().includes(searchQuery.toLowerCase())
    );
  });

  return (
    <div className="space-y-6">
      {/* Top Header Card */}
      <div className="bg-gradient-to-r from-[#1C0B18] via-[#2A1525] to-[#1C0B18] text-[#FEFAF8] p-6 rounded-2xl border border-white/10 shadow-lg flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-[#C8877A]/20 rounded-xl border border-[#C8877A]/30">
              <Database className="w-6 h-6 text-[#C8877A]" />
            </div>
            <div>
              <h1 className="text-xl font-bold font-serif flex items-center gap-2">
                MySQL Clinical Database
                <span className="text-[10px] font-mono font-normal bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 px-2 py-0.5 rounded-full flex items-center gap-1">
                  <ShieldCheck className="w-3 h-3" /> Persistent Storage Active
                </span>
              </h1>
              <p className="text-xs text-[#8A7A82] mt-0.5">
                Live MySQL 8.0 instance (<code className="font-mono text-[#E8B4AC]">kannamma_db</code>) — Real-time clinical persistence audit
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {lastRefreshed && (
            <span className="text-[11px] font-mono text-[#8A7A82]">
              Refreshed: {lastRefreshed}
            </span>
          )}
          <button
            onClick={fetchRecords}
            disabled={loading}
            className="flex items-center gap-2 px-4 py-2 bg-[#C8877A] text-white rounded-xl text-xs font-bold hover:bg-[#b57669] transition-all shadow-md active:scale-95 disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh DB
          </button>
        </div>
      </div>

      {/* Database Summary Counters */}
      {errorMsg && (
        <div className="bg-red-50 border border-red-200 text-red-700 text-xs font-mono px-4 py-3 rounded-xl">
          {errorMsg}
        </div>
      )}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3">
        {tableTabs.map(tab => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`p-3.5 rounded-2xl border text-left transition-all ${
                isActive
                  ? 'bg-[#1C0B18] text-[#FEFAF8] border-[#C8877A] shadow-md scale-[1.02]'
                  : 'bg-white text-[#2A1525] border-gray-100 hover:border-gray-200 hover:bg-gray-50/50'
              }`}
            >
              <div className="flex items-center justify-between">
                <Icon className={`w-4 h-4 ${isActive ? 'text-[#C8877A]' : 'text-gray-400'}`} />
                <span className={`text-xs font-mono font-bold px-2 py-0.5 rounded-full ${
                  isActive ? 'bg-[#C8877A]/20 text-[#E8B4AC]' : 'bg-gray-100 text-gray-600'
                }`}>
                  {tab.count}
                </span>
              </div>
              <p className={`text-sm font-bold mt-2 truncate ${isActive ? 'text-white' : 'text-[#2A1525]'}`}>
                {tab.label}
              </p>
              <p className={`text-[10px] font-mono mt-0.5 ${isActive ? 'text-[#8A7A82]' : 'text-gray-400'}`}>
                table: {tab.id}
              </p>
            </button>
          );
        })}
      </div>

      {/* Main Table View */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
        {/* Table Toolbar */}
        <div className="p-4 border-b border-gray-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-gray-50/50">
          <div className="flex items-center gap-2">
            <HardDrive className="w-4 h-4 text-[#C8877A]" />
            <h2 className="text-sm font-bold text-[#2A1525] uppercase tracking-wider font-mono">
              SELECT * FROM {activeTab};
            </h2>
            <span className="text-xs text-gray-500">({filteredData.length} records)</span>
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              placeholder="Search table rows..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 text-xs bg-white border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#C8877A]/20 focus:border-[#C8877A]"
            />
          </div>
        </div>

        {/* Data Table */}
        <div className="overflow-x-auto max-h-[500px]">
          {loading ? (
            <div className="p-12 text-center text-gray-400 font-mono text-xs">
              <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-[#C8877A]" />
              Querying MySQL clinical engine...
            </div>
          ) : filteredData.length === 0 ? (
            <div className="p-12 text-center text-gray-400 font-mono text-xs">
              No records found in <code className="text-gray-600 font-bold">{activeTab}</code>
            </div>
          ) : (
            <table className="w-full text-left text-xs">
              <thead className="bg-gray-100/70 border-b border-gray-200 sticky top-0 font-mono text-[11px] text-gray-700 uppercase tracking-wider">
                <tr>
                  {Object.keys(filteredData[0]).map((col) => (
                    <th key={col} className="px-4 py-3 font-semibold border-r border-gray-200/50 last:border-r-0">
                      {col}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 font-mono text-[11px]">
                {filteredData.map((row, idx) => (
                  <tr key={idx} className="hover:bg-[#C8877A]/5 transition-colors">
                    {Object.values(row).map((val, cellIdx) => (
                      <td key={cellIdx} className="px-4 py-2.5 max-w-xs truncate border-r border-gray-100 last:border-r-0 text-gray-800">
                        {val === null || val === undefined ? (
                          <span className="text-gray-300 italic">NULL</span>
                        ) : typeof val === 'object' ? (
                          JSON.stringify(val)
                        ) : (
                          String(val)
                        )}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
