'use client';

import React, { useState, useEffect } from 'react';
import {
  Bluetooth,
  HeartPulse,
  Moon,
  Footprints,
  Thermometer,
  BatteryCharging,
  Sparkles,
  Loader2,
  Power,
  CheckCircle2,
} from 'lucide-react';
import { useLiveTranslation } from '@/components/LiveTranslationContext';

export default function SmartRingDemoCard() {
  const { tr } = useLiveTranslation();
  const [status, setStatus] = useState<'disconnected' | 'scanning' | 'connected'>('disconnected');
  const [heartRate, setHeartRate] = useState(76);
  const [steps, setSteps] = useState(4280);

  useEffect(() => {
    if (status !== 'connected') return;
    const interval = setInterval(() => {
      setHeartRate((prev) => {
        const delta = Math.random() > 0.5 ? 1 : -1;
        return Math.min(84, Math.max(70, prev + delta));
      });
      setSteps((prev) => prev + Math.floor(Math.random() * 6));
    }, 3500);
    return () => clearInterval(interval);
  }, [status]);

  const handleConnect = () => {
    setStatus('scanning');
    setTimeout(() => {
      setStatus('connected');
    }, 1600);
  };

  const handleDisconnect = () => {
    setStatus('disconnected');
  };

  return (
    <section className="bg-gradient-to-br from-[#2A1525] via-[#3A1D33] to-[#241020] text-[#FEFAF8] rounded-3xl p-6 shadow-lg border border-white/10 space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-[#C8877A]/20 text-[#E8B4AC] border border-[#C8877A]/35">
              <Bluetooth className="w-3 h-3" /> {tr('Smart Ring Companion')}
            </span>
            <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded-full bg-white/10 text-[#E8B4AC]/90">
              {tr('Demo Simulation')}
            </span>
          </div>
          <h3 className="font-serif text-xl font-semibold">
            {status === 'connected'
              ? tr('Kannamma Ring v2 Connected')
              : status === 'scanning'
              ? tr('Searching Nearby Smart Ring...')
              : tr('Pair Your Kannamma Smart Ring')}
          </h3>
          <p className="text-xs text-[#E8B4AC]/80 max-w-xl">
            {status === 'connected'
              ? tr('Interactive hardware preview active — showing simulated wearable wellness signals alongside your clinical records.')
              : tr('Preview effortless wearable sync for resting heart rate, restorative sleep, daily steps, and gentle skin temperature tracking.')}
          </p>
        </div>

        {status === 'connected' && (
          <div className="flex items-center gap-2 bg-emerald-500/15 border border-emerald-400/30 text-emerald-200 px-3 py-1.5 rounded-xl text-xs font-mono">
            <BatteryCharging className="w-4 h-4" />
            <span>Kannamma Ring v2 • {tr('Battery')} 88%</span>
          </div>
        )}
      </div>

      {status === 'disconnected' && (
        <div className="bg-white/5 border border-white/10 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#C8877A] to-[#9E5D52] flex items-center justify-center shrink-0 shadow-md">
              <Sparkles className="w-6 h-6 text-white" />
            </div>
            <div>
              <p className="text-sm font-semibold text-white">{tr('Ready to Pair (Interactive Demo)')}</p>
              <p className="text-xs text-[#E8B4AC]/75">
                {tr('Tap Connect Smart Ring to simulate discovering and streaming live ring metrics.')}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleConnect}
            className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-2xl bg-gradient-to-r from-[#C8877A] to-[#D99B8E] hover:from-[#B57669] hover:to-[#C8877A] text-[#2A1525] font-bold text-sm shadow-lg transition-all active:scale-95 cursor-pointer shrink-0"
          >
            <Bluetooth className="w-4 h-4" />
            <span>{tr('Connect Smart Ring')}</span>
          </button>
        </div>
      )}

      {status === 'scanning' && (
        <div className="bg-white/5 border border-[#C8877A]/30 rounded-2xl p-6 flex items-center justify-center gap-3 text-sm text-[#E8B4AC]">
          <Loader2 className="w-5 h-5 animate-spin text-[#C8877A]" />
          <span className="font-mono text-xs">
            {tr('Searching for nearby Kannamma Smart Ring via Bluetooth Low Energy...')}
          </span>
        </div>
      )}

      {status === 'connected' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <div className="bg-white/10 border border-white/10 rounded-2xl p-3.5 space-y-1">
              <div className="flex items-center justify-between text-[11px] text-[#E8B4AC]">
                <span>{tr('Resting Heart Rate')}</span>
                <HeartPulse className="w-4 h-4 text-rose-300" />
              </div>
              <p className="font-mono text-xl font-bold text-white">{heartRate} bpm</p>
              <p className="text-[10px] text-emerald-300">{tr('Steady & Calm (Demo)')}</p>
            </div>

            <div className="bg-white/10 border border-white/10 rounded-2xl p-3.5 space-y-1">
              <div className="flex items-center justify-between text-[11px] text-[#E8B4AC]">
                <span>{tr('Sleep Quality')}</span>
                <Moon className="w-4 h-4 text-indigo-300" />
              </div>
              <p className="font-mono text-xl font-bold text-white">8h 10m</p>
              <p className="text-[10px] text-emerald-300">{tr('86% Deep Rest (Demo)')}</p>
            </div>

            <div className="bg-white/10 border border-white/10 rounded-2xl p-3.5 space-y-1">
              <div className="flex items-center justify-between text-[11px] text-[#E8B4AC]">
                <span>{tr('Daily Steps')}</span>
                <Footprints className="w-4 h-4 text-amber-300" />
              </div>
              <p className="font-mono text-xl font-bold text-white">{steps.toLocaleString()}</p>
              <p className="text-[10px] text-[#E8B4AC]/80">{tr('Goal: 5,000 gentle steps')}</p>
            </div>

            <div className="bg-white/10 border border-white/10 rounded-2xl p-3.5 space-y-1">
              <div className="flex items-center justify-between text-[11px] text-[#E8B4AC]">
                <span>{tr('Skin Temp')}</span>
                <Thermometer className="w-4 h-4 text-emerald-300" />
              </div>
              <p className="font-mono text-xl font-bold text-white">+0.1°C</p>
              <p className="text-[10px] text-emerald-300">{tr('Baseline Normal (Demo)')}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs pt-1">
            <span className="inline-flex items-center gap-1.5 text-emerald-300 font-mono text-[11px]">
              <CheckCircle2 className="w-3.5 h-3.5" />
              {tr('Live Demo Simulation active • Hardware BLE integration queued for Phase-II')}
            </span>
            <button
              type="button"
              onClick={handleDisconnect}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-[#E8B4AC] text-xs font-semibold cursor-pointer"
            >
              <Power className="w-3.5 h-3.5" />
              <span>{tr('Disconnect')}</span>
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
