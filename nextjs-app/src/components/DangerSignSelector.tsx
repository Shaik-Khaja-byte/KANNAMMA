'use client';

import React from 'react';
import { AlertTriangle, Check } from 'lucide-react';
import { MATERNAL_DANGER_SIGNS } from '@/lib/clinicalRiskEngine';

interface DangerSignSelectorProps {
  selected: string[];
  onChange: (next: string[]) => void;
  compact?: boolean;
}

export default function DangerSignSelector({
  selected,
  onChange,
  compact = false,
}: DangerSignSelectorProps) {
  const toggleSign = (label: string) => {
    if (selected.includes(label)) {
      onChange(selected.filter((item) => item !== label));
    } else {
      onChange([...selected, label]);
    }
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-[#2A1525] flex items-center gap-1.5">
          <AlertTriangle className="w-3.5 h-3.5 text-[#C8877A]" />
          Quick-Select Maternal Danger Signs (Tap any observed)
        </span>
        {selected.length > 0 && (
          <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-rose-100 text-rose-700">
            {selected.length} selected
          </span>
        )}
      </div>

      <div className={`flex flex-wrap gap-2 ${compact ? 'text-[11px]' : 'text-xs'}`}>
        {MATERNAL_DANGER_SIGNS.map((sign) => {
          const active = selected.includes(sign.label);
          const isCritical = sign.severity === 'critical';
          return (
            <button
              key={sign.id}
              type="button"
              onClick={() => toggleSign(sign.label)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border font-medium transition-all cursor-pointer ${
                active
                  ? isCritical
                    ? 'bg-red-600 text-white border-red-600 shadow-sm'
                    : 'bg-amber-600 text-white border-amber-600 shadow-sm'
                  : 'bg-[#FEFAF8] hover:bg-[#F5E8E6] text-[#2A1525] border-[#C8877A]/25'
              }`}
            >
              {active && <Check className="w-3 h-3 shrink-0" />}
              <span>{sign.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
