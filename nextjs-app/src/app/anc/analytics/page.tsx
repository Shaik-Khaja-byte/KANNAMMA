'use client';

import React, { useState, useEffect } from 'react';
import { useAncData } from '../components/AncDataContext';
import { useLanguage } from '../components/LanguageContext';
import { 
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, 
  LineChart, Line, AreaChart, Area, PieChart, Pie, Cell, Legend, CartesianGrid
} from 'recharts';
import { 
  PieChart as PieIcon, TrendingUp, Users, AlertTriangle 
} from 'lucide-react';

export default function AncAnalytics() {
  const { mothers, checkups, referrals } = useAncData();
  const { t } = useLanguage();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) {
    return (
      <div className="h-96 flex items-center justify-center font-mono text-xs text-[#8A7A82]">
        Loading analytical telemetry streams...
      </div>
    );
  }

  const totalMothers = mothers.length;
  const safeTotal = Math.max(totalMothers, 1);

  // 1. Dynamic Pregnancies by Area / Village from live DB mothers
  const villageCounts = mothers.reduce<Record<string, number>>((acc, m) => {
    const label = (m.village || m.district || 'Area N/A').trim();
    acc[label] = (acc[label] || 0) + 1;
    return acc;
  }, {});
  const villageData = Object.entries(villageCounts)
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 8);

  // 2. Calculate Trimester Distribution
  const trim1 = mothers.filter(m => m.week >= 1 && m.week <= 13).length;
  const trim2 = mothers.filter(m => m.week >= 14 && m.week <= 26).length;
  const trim3 = mothers.filter(m => m.week >= 27).length;

  const trimesterData = [
    { name: 'Trimester 1 (Wk 1-13)', value: trim1, color: '#E8B4AC' },
    { name: 'Trimester 2 (Wk 14-26)', value: trim2, color: '#C8877A' },
    { name: 'Trimester 3 (Wk 27+)', value: trim3, color: '#2A1525' }
  ];

  // 3. Real Clinical Anomalies across ANC Checkup Milestones + Live Cohort
  const stages = ['ANC-1', 'ANC-2', 'ANC-3', 'ANC-4'];
  const anomaliesTrendData = [
    ...stages.map(stage => {
      const stageRows = checkups.filter(c => (c.visit_stage || '').toUpperCase().startsWith(stage));
      return {
        label: stage,
        anemia: stageRows.filter(c => c.hb_level !== null && c.hb_level < 10.5).length,
        hypertension: stageRows.filter(c => c.bp_systolic >= 140 || c.bp_diastolic >= 90).length,
        diabetes: stageRows.filter(c => c.blood_glucose !== null && c.blood_glucose >= 140).length,
      };
    }),
    {
      label: 'Cohort',
      anemia: mothers.filter(m => m.hbLevel > 0 && m.hbLevel < 10.5).length,
      hypertension: mothers.filter(m => {
        const [sys, dia] = (m.bp || '120/80').split('/').map(Number);
        return sys >= 140 || dia >= 90;
      }).length,
      diabetes: mothers.filter(m => m.glucoseLevel >= 140).length,
    }
  ];

  // 4. Real ANC Milestone Completion % across Cohort
  const complianceData = stages.map((stage, idx) => ({
    label: stage,
    index: totalMothers > 0
      ? Math.round((mothers.filter(m => m.ancVisitsCompleted >= idx + 1).length / totalMothers) * 100)
      : 0,
  }));

  const totalHighRisk = mothers.filter(m => m.riskLevel === 'red').length;
  const totalModerateRisk = mothers.filter(m => m.riskLevel === 'yellow').length;
  const riskIndex = totalMothers > 0
    ? ((totalHighRisk * 3 + totalModerateRisk * 1.5) / totalMothers).toFixed(1)
    : '0.0';
  const avgAdherence = totalMothers > 0
    ? Math.round(mothers.reduce((acc, m) => acc + m.complianceRate, 0) / safeTotal)
    : 0;
  const activeReferralsCount = referrals.filter(r => r.status !== 'admitted').length;
  const avgReferralEta = referrals.length > 0
    ? Math.round(referrals.reduce((s, r) => s + (r.etaMinutes || 25), 0) / referrals.length)
    : null;

  return (
    <div className="space-y-6">
      {/* Title */}
      <div>
        <h2 className="text-2xl font-serif font-bold text-[#2A1525] tracking-tight">
          {t('analytics')}
        </h2>
        <p className="text-xs text-[#8A7A82] font-mono">
          Consolidated clinical analytics, epidemiological risk trends, and field worker compliance performance indicators.
        </p>
      </div>

      {/* Top telemetry summaries */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-[#C8877A]/10 p-4 rounded-xl shadow-sm">
          <span className="text-[9px] font-bold text-[#8A7A82] uppercase tracking-wider block">Epidemiological Risk Index</span>
          <div className="flex items-baseline gap-2 mt-1">
            <span className="text-xl font-bold text-[#2A1525] font-mono">
              {riskIndex}
            </span>
            <span className="text-[10px] text-red-600 bg-red-50 px-1.5 py-0.5 rounded font-mono font-bold">
              {totalHighRisk} High / {totalModerateRisk} Mod
            </span>
          </div>
        </div>
        <div className="bg-white border border-[#C8877A]/10 p-4 rounded-xl shadow-sm">
          <span className="text-[9px] font-bold text-[#8A7A82] uppercase tracking-wider block">Average Supplement Adherence</span>
          <div className="flex items-baseline gap-2 mt-1">
            <span className="text-xl font-bold text-green-600 font-mono">
              {avgAdherence}%
            </span>
            <span className="text-[10px] text-green-700 bg-green-50 px-1.5 py-0.5 rounded font-mono font-bold">
              {checkups.length} Checkups Logged
            </span>
          </div>
        </div>
        <div className="bg-white border border-[#C8877A]/10 p-4 rounded-xl shadow-sm">
          <span className="text-[9px] font-bold text-[#8A7A82] uppercase tracking-wider block">Emergency Referral SLA</span>
          <div className="flex items-baseline gap-2 mt-1">
            <span className="text-xl font-bold text-[#2A1525] font-mono">
              {avgReferralEta !== null ? `${avgReferralEta} mins` : '0 SOS'}
            </span>
            <span className="text-[10px] text-[#C8877A] font-mono">
              {activeReferralsCount} active transit(s)
            </span>
          </div>
        </div>
      </div>

      {/* Graphs Workspace Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        
        {/* Graph 1: Caseload by Village */}
        <div className="bg-white border border-[#C8877A]/10 rounded-2xl p-5 shadow-sm space-y-4">
          <h3 className="text-xs font-serif font-bold text-[#2A1525] uppercase tracking-wider flex items-center gap-1.5 border-b border-[#C8877A]/10 pb-2">
            <Users className="w-4 h-4 text-[#C8877A]" />
            {t('villagepregnancy')}
          </h3>
          <div className="h-60 w-full">
            {totalMothers === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-[#8A7A82]">
                No registered mothers in database yet.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={villageData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <XAxis dataKey="name" stroke="#8A7A82" fontSize={10} tickLine={false} />
                  <YAxis stroke="#8A7A82" fontSize={10} tickLine={false} allowDecimals={false} />
                  <Tooltip 
                    contentStyle={{ backgroundColor: '#1C0B18', color: '#FEFAF8', borderRadius: '12px', fontSize: '11px', border: 'none' }}
                  />
                  <Bar dataKey="count" fill="#C8877A" radius={[4, 4, 0, 0]} barSize={24} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* Graph 2: Trimester Distribution */}
        <div className="bg-white border border-[#C8877A]/10 rounded-2xl p-5 shadow-sm space-y-4">
          <h3 className="text-xs font-serif font-bold text-[#2A1525] uppercase tracking-wider flex items-center gap-1.5 border-b border-[#C8877A]/10 pb-2">
            <PieIcon className="w-4 h-4 text-[#C8877A]" />
            {t('trimesterdist')}
          </h3>
          <div className="h-60 w-full flex flex-col sm:flex-row items-center justify-around">
            <div className="h-44 w-44">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={trimesterData}
                    cx="50%"
                    cy="50%"
                    innerRadius={50}
                    outerRadius={70}
                    paddingAngle={3}
                    dataKey="value"
                  >
                    {trimesterData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip 
                    contentStyle={{ backgroundColor: '#1C0B18', color: '#FEFAF8', borderRadius: '12px', fontSize: '11px', border: 'none' }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
            
            {/* Legend indicators */}
            <div className="space-y-2 text-xs">
              {trimesterData.map((t, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <div className="w-3 h-3 rounded-full" style={{ backgroundColor: t.color }} />
                  <span className="text-[#8A7A82]">{t.name}: <strong>{t.value} Mothers</strong></span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Graph 3: Clinical Anomalies Trends */}
        <div className="bg-white border border-[#C8877A]/10 rounded-2xl p-5 shadow-sm space-y-4">
          <h3 className="text-xs font-serif font-bold text-[#2A1525] uppercase tracking-wider flex items-center gap-1.5 border-b border-[#C8877A]/10 pb-2">
            <AlertTriangle className="w-4 h-4 text-red-600" />
            {t('riskTrends')}
          </h3>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={anomaliesTrendData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#FEFAF8" />
                <XAxis dataKey="label" stroke="#8A7A82" fontSize={10} tickLine={false} />
                <YAxis stroke="#8A7A82" fontSize={10} tickLine={false} allowDecimals={false} />
                <Tooltip 
                  contentStyle={{ backgroundColor: '#1C0B18', color: '#FEFAF8', borderRadius: '12px', fontSize: '11px', border: 'none' }}
                />
                <Legend wrapperStyle={{ fontSize: '10px', fontFamily: 'monospace' }} />
                <Line type="monotone" dataKey="anemia" name="Anemia Cases" stroke="#C8877A" strokeWidth={1.5} dot={{ r: 3 }} />
                <Line type="monotone" dataKey="hypertension" name="BP Risks" stroke="#2A1525" strokeWidth={1.5} dot={{ r: 3 }} />
                <Line type="monotone" dataKey="diabetes" name="Diabetes (GDM)" stroke="#B8906A" strokeWidth={1.5} dot={{ r: 3 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Graph 4: ANC Attendance Index */}
        <div className="bg-white border border-[#C8877A]/10 rounded-2xl p-5 shadow-sm space-y-4">
          <h3 className="text-xs font-serif font-bold text-[#2A1525] uppercase tracking-wider flex items-center gap-1.5 border-b border-[#C8877A]/10 pb-2">
            <TrendingUp className="w-4 h-4 text-[#C8877A]" />
            {t('attendance')}
          </h3>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={complianceData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="colorCompliance" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#C8877A" stopOpacity={0.2}/>
                    <stop offset="95%" stopColor="#C8877A" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <XAxis dataKey="label" stroke="#8A7A82" fontSize={10} tickLine={false} />
                <YAxis stroke="#8A7A82" fontSize={10} tickLine={false} unit="%" />
                <Tooltip 
                  contentStyle={{ backgroundColor: '#1C0B18', color: '#FEFAF8', borderRadius: '12px', fontSize: '11px', border: 'none' }}
                />
                <Area type="monotone" dataKey="index" name="Milestone Coverage" stroke="#C8877A" fillOpacity={1} fill="url(#colorCompliance)" strokeWidth={1.5} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

      </div>
    </div>
  );
}
