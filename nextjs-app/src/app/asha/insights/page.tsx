'use client';

import React, { useMemo } from 'react';
import Link from 'next/link';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { Brain, AlertTriangle, Activity, ArrowRight } from 'lucide-react';
import { useOffline } from '../components/OfflineContext';

export default function InsightsPage() {
  const { offlineMothers, loadingMothers } = useOffline();

  const riskCounts = useMemo(() => {
    const red = offlineMothers.filter((m) => m.riskLevel === 'red').length;
    const yellow = offlineMothers.filter((m) => m.riskLevel === 'yellow').length;
    const green = offlineMothers.filter((m) => m.riskLevel === 'green').length;
    return [
      { name: 'High Risk', value: red, color: '#EF4444' },
      { name: 'Moderate', value: yellow, color: '#F59E0B' },
      { name: 'Normal', value: green, color: '#10B981' },
    ];
  }, [offlineMothers]);

  const villageRiskData = useMemo(() => {
    const map = new Map<string, { village: string; highRisk: number; moderate: number; normal: number }>();
    for (const m of offlineMothers) {
      const v = m.village || 'Unassigned';
      const entry = map.get(v) || { village: v, highRisk: 0, moderate: 0, normal: 0 };
      if (m.riskLevel === 'red') entry.highRisk += 1;
      else if (m.riskLevel === 'yellow') entry.moderate += 1;
      else entry.normal += 1;
      map.set(v, entry);
    }
    return Array.from(map.values());
  }, [offlineMothers]);

  const observations = useMemo(() => {
    const items: { motherId: string; motherName: string; village: string; severity: 'red' | 'yellow'; reason: string }[] = [];
    for (const m of offlineMothers) {
      const [sysStr, diaStr] = (m.bp || '120/80').split('/');
      const sys = parseInt(sysStr, 10) || 120;
      const dia = parseInt(diaStr, 10) || 80;
      const reasons: string[] = [];

      if (sys >= 140 || dia >= 90) reasons.push(`Hypertension alert (BP ${m.bp})`);
      if (m.hbLevel < 10) reasons.push(`Anemia risk (Hb ${m.hbLevel} g/dL)`);
      if ((m.glucoseLevel ?? 0) >= 140) reasons.push(`Elevated glucose (${m.glucoseLevel} mg/dL)`);
      if (m.missedCheckins > 0) reasons.push(`${m.missedCheckins} missed check-in(s)`);
      if (m.riskLevel === 'red' && reasons.length === 0) reasons.push(m.aiRiskExplanation || 'High-risk clinical flag');

      if (reasons.length > 0) {
        items.push({
          motherId: m.id,
          motherName: m.name,
          village: m.village || 'Area N/A',
          severity: m.riskLevel === 'red' || sys >= 140 || m.hbLevel < 7 ? 'red' : 'yellow',
          reason: reasons.join(' • '),
        });
      }
    }
    return items;
  }, [offlineMothers]);

  if (loadingMothers) {
    return <p className="text-xs text-[#8A7A82] py-12 text-center">Computing risk analytics from MySQL...</p>;
  }

  return (
    <div className="space-y-6">
      {/* Top Clinical Summary */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white border border-[#C8877A]/15 rounded-3xl p-5">
          <p className="text-xs font-bold uppercase text-[#8A7A82]">Anemia Cases (Hb &lt; 11)</p>
          <p className="text-3xl font-serif font-bold text-amber-600 mt-1">
            {offlineMothers.filter((m) => m.hbLevel < 11).length}
          </p>
          <p className="text-[11px] text-[#8A7A82] mt-1">Requires IFA supplementation follow-up</p>
        </div>
        <div className="bg-white border border-[#C8877A]/15 rounded-3xl p-5">
          <p className="text-xs font-bold uppercase text-[#8A7A82]">Hypertension Flags (BP &ge; 140/90)</p>
          <p className="text-3xl font-serif font-bold text-red-600 mt-1">
            {
              offlineMothers.filter((m) => {
                const [s, d] = (m.bp || '120/80').split('/').map(Number);
                return s >= 140 || d >= 90;
              }).length
            }
          </p>
          <p className="text-[11px] text-[#8A7A82] mt-1">Immediate PHC / Doctor referral priority</p>
        </div>
        <div className="bg-white border border-[#C8877A]/15 rounded-3xl p-5">
          <p className="text-xs font-bold uppercase text-[#8A7A82]">Average ANC Visits Completed</p>
          <p className="text-3xl font-serif font-bold text-[#2A1525] mt-1">
            {offlineMothers.length > 0
              ? (
                  offlineMothers.reduce((s, m) => s + (m.ancVisitsCompleted ?? 0), 0) /
                  offlineMothers.length
                ).toFixed(1)
              : '0.0'}{' '}
            / 4
          </p>
          <p className="text-[11px] text-[#8A7A82] mt-1">RMNCH+A 4-visit target</p>
        </div>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-[#C8877A]/15 rounded-3xl p-6">
          <h3 className="font-serif text-lg font-bold text-[#2A1525] mb-4 flex items-center gap-2">
            <Activity className="w-4 h-4 text-[#C8877A]" /> Village Risk Distribution (Live DB)
          </h3>
          {villageRiskData.length === 0 ? (
            <p className="text-xs text-[#8A7A82] py-12 text-center">No mother records to plot.</p>
          ) : (
            <div className="h-[260px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={villageRiskData}>
                  <XAxis dataKey="village" tick={{ fontSize: 11 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="highRisk" name="High Risk" stackId="a" fill="#EF4444" />
                  <Bar dataKey="moderate" name="Moderate" stackId="a" fill="#F59E0B" />
                  <Bar dataKey="normal" name="Normal" stackId="a" fill="#10B981" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="bg-white border border-[#C8877A]/15 rounded-3xl p-6">
          <h3 className="font-serif text-lg font-bold text-[#2A1525] mb-4 flex items-center gap-2">
            <Brain className="w-4 h-4 text-[#C8877A]" /> Sector Risk Breakdown
          </h3>
          <div className="h-[260px]">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={riskCounts} dataKey="value" nameKey="name" innerRadius={55} outerRadius={90} paddingAngle={4}>
                  {riskCounts.map((entry, idx) => (
                    <Cell key={idx} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Clinical Observations Derived From Real Mother Records */}
      <div className="bg-white border border-[#C8877A]/15 rounded-3xl p-6">
        <h3 className="font-serif text-lg font-bold text-[#2A1525] mb-4">
          Active Clinical Risk Observations ({observations.length})
        </h3>
        {observations.length === 0 ? (
          <p className="text-xs text-[#8A7A82]">All registered mothers currently have normal clinical vitals.</p>
        ) : (
          <div className="space-y-3">
            {observations.map((obs) => (
              <Link
                key={obs.motherId}
                href={`/asha/mothers?select=${obs.motherId}`}
                className="flex items-center justify-between p-4 rounded-2xl border border-[#C8877A]/15 bg-[#FEFAF8] hover:bg-[#F5E8E6]/40 transition-all"
              >
                <div className="flex items-center gap-3">
                  <AlertTriangle
                    className={`w-5 h-5 shrink-0 ${
                      obs.severity === 'red' ? 'text-red-500' : 'text-amber-500'
                    }`}
                  />
                  <div>
                    <p className="text-sm font-bold text-[#2A1525]">
                      {obs.motherName} <span className="text-xs font-normal text-[#8A7A82]">• {obs.village}</span>
                    </p>
                    <p className="text-xs text-[#8A7A82]">{obs.reason}</p>
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-[#C8877A]" />
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
