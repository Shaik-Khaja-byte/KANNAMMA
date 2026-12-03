'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { Send, MessageSquare, PhoneCall, Loader2 } from 'lucide-react';
import { useOffline } from '../components/OfflineContext';

interface ReminderRow {
  id: number;
  mother_id: number;
  mother_name: string;
  phone: string;
  village: string;
  channel: 'sms' | 'whatsapp' | 'ivr_voice' | 'in_person';
  reminder_type: 'anc' | 'ifa' | 'tt' | 'followup' | 'general';
  message: string;
  status: string;
  sent_at: string;
}

export default function RemindersAndAudioPage() {
  const { offlineMothers } = useOffline();
  const [selectedMotherId, setSelectedMotherId] = useState<string>('');
  const [reminders, setReminders] = useState<ReminderRow[]>([]);
  const [loading, setLoading] = useState(true);

  const [messageText, setMessageText] = useState('');
  const [channel, setChannel] = useState<'sms' | 'whatsapp' | 'ivr_voice'>('sms');
  const [reminderType, setReminderType] = useState<'anc' | 'ifa' | 'tt' | 'followup'>('anc');
  const [sending, setSending] = useState(false);

  const loadReminders = useCallback(async (motherId?: string) => {
    setLoading(true);
    try {
      const url = motherId
        ? `/api/asha/reminders?mother_id=${encodeURIComponent(motherId)}`
        : '/api/asha/reminders';
      const res = await fetch(url, { cache: 'no-store' });
      if (res.ok) setReminders(await res.json());
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!selectedMotherId && offlineMothers.length > 0) {
      setSelectedMotherId(offlineMothers[0].id);
    }
  }, [offlineMothers, selectedMotherId]);

  useEffect(() => {
    if (selectedMotherId) loadReminders(selectedMotherId);
    else loadReminders();
  }, [selectedMotherId, loadReminders]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedMotherId || !messageText.trim()) return;
    setSending(true);
    try {
      const res = await fetch('/api/asha/reminders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mother_id: Number(selectedMotherId),
          channel,
          reminder_type: reminderType,
          message: messageText.trim(),
        }),
      });
      if (res.ok) {
        setMessageText('');
        await loadReminders(selectedMotherId);
      }
    } finally {
      setSending(false);
    }
  };

  const selectedMother = offlineMothers.find((m) => m.id === selectedMotherId);

  const quickTemplates = [
    { type: 'anc' as const, text: 'Namaste! Your ANC checkup is due this week at the Sub-Center. Please bring your MCP card.' },
    { type: 'ifa' as const, text: 'Reminder: Please take your daily Iron & Folic Acid (IFA) tablet after meals.' },
    { type: 'tt' as const, text: 'Reminder: Your next Tetanus Toxoid (TT) dose is scheduled. Visit the PHC/Sub-Center.' },
  ];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* Left: Mother Selector */}
      <div className="lg:col-span-4 bg-white border border-[#C8877A]/15 rounded-3xl p-4 space-y-2 max-h-[600px] overflow-y-auto">
        <h3 className="font-serif text-base font-bold text-[#2A1525] px-2 pb-2 border-b border-[#C8877A]/10">
          Registered Mothers ({offlineMothers.length})
        </h3>
        {offlineMothers.map((m) => (
          <button
            key={m.id}
            onClick={() => setSelectedMotherId(m.id)}
            className={`w-full text-left p-3 rounded-2xl transition-all cursor-pointer flex items-center justify-between ${
              selectedMotherId === m.id
                ? 'bg-[#2A1525] text-white'
                : 'hover:bg-[#F5E8E6]/50 text-[#2A1525]'
            }`}
          >
            <div>
              <p className="text-xs font-bold">{m.name}</p>
              <p className={`text-[10px] ${selectedMotherId === m.id ? 'text-[#D8A48F]' : 'text-[#8A7A82]'}`}>
                {m.village} • {m.phone || 'No phone'}
              </p>
            </div>
            <span className="text-[10px] font-mono">Wk {m.week}</span>
          </button>
        ))}
      </div>

      {/* Right: Reminder Composer & DB History */}
      <div className="lg:col-span-8 bg-white border border-[#C8877A]/15 rounded-3xl p-6 flex flex-col justify-between space-y-5">
        <div>
          <div className="flex justify-between items-center pb-4 border-b border-[#C8877A]/10">
            <div>
              <h3 className="font-serif text-lg font-bold text-[#2A1525]">
                {selectedMother ? `Reminders & Voice Follow-up — ${selectedMother.name}` : 'Select a Mother'}
              </h3>
              <p className="text-xs text-[#8A7A82]">
                All sent SMS, WhatsApp, and IVR voice reminders are logged to MySQL
              </p>
            </div>
            {selectedMother?.phone && (
              <a
                href={`tel:${selectedMother.phone}`}
                className="px-3 py-1.5 rounded-full bg-emerald-50 text-emerald-700 text-xs font-semibold flex items-center gap-1.5"
              >
                <PhoneCall className="w-3.5 h-3.5" /> Call
              </a>
            )}
          </div>

          {/* Quick Templates */}
          <div className="flex flex-wrap gap-2 py-3">
            {quickTemplates.map((tpl) => (
              <button
                key={tpl.type}
                type="button"
                onClick={() => {
                  setReminderType(tpl.type);
                  setMessageText(tpl.text);
                }}
                className="px-3 py-1.5 rounded-full bg-[#F5E8E6]/60 hover:bg-[#F5E8E6] text-[11px] font-semibold text-[#2A1525] cursor-pointer"
              >
                + {tpl.type.toUpperCase()} Template
              </button>
            ))}
          </div>

          {/* History */}
          <div className="space-y-2.5 max-h-[300px] overflow-y-auto py-2">
            {loading ? (
              <div className="py-8 flex justify-center items-center gap-2 text-xs text-[#8A7A82]">
                <Loader2 className="w-4 h-4 animate-spin" /> Loading reminder logs...
              </div>
            ) : reminders.length === 0 ? (
              <div className="py-8 text-center text-xs text-[#8A7A82]">
                <MessageSquare className="w-6 h-6 mx-auto mb-2 text-[#C8877A]/60" />
                No reminders logged for this mother yet.
              </div>
            ) : (
              reminders.map((r) => (
                <div
                  key={r.id}
                  className="bg-[#FEFAF8] border border-[#C8877A]/15 rounded-2xl p-3.5 text-xs space-y-1"
                >
                  <div className="flex justify-between items-center">
                    <span className="font-bold uppercase text-[10px] text-[#C8877A]">
                      {r.channel.replace('_', ' ')} • {r.reminder_type}
                    </span>
                    <span className="text-[10px] text-[#8A7A82]">
                      {new Date(r.sent_at).toLocaleString('en-IN')}
                    </span>
                  </div>
                  <p className="text-[#2A1525]">{r.message}</p>
                </div>
              ))
            )}
          </div>
        </div>

        <form onSubmit={handleSend} className="space-y-3 pt-3 border-t border-[#C8877A]/10">
          <div className="flex flex-wrap gap-2 text-xs">
            <select
              value={channel}
              onChange={(e) => setChannel(e.target.value as 'sms' | 'whatsapp' | 'ivr_voice')}
              className="px-3 py-2 rounded-xl border border-[#C8877A]/20 bg-[#FEFAF8]"
            >
              <option value="sms">SMS</option>
              <option value="whatsapp">WhatsApp</option>
              <option value="ivr_voice">IVR Voice Call</option>
            </select>
            <select
              value={reminderType}
              onChange={(e) => setReminderType(e.target.value as 'anc' | 'ifa' | 'tt' | 'followup')}
              className="px-3 py-2 rounded-xl border border-[#C8877A]/20 bg-[#FEFAF8]"
            >
              <option value="anc">ANC Visit</option>
              <option value="ifa">IFA Tablets</option>
              <option value="tt">TT Immunization</option>
              <option value="followup">General Follow-up</option>
            </select>
          </div>

          <div className="flex gap-2">
            <input
              type="text"
              value={messageText}
              onChange={(e) => setMessageText(e.target.value)}
              placeholder="Write reminder or voice script..."
              className="flex-1 px-4 py-2.5 rounded-xl border border-[#C8877A]/20 bg-[#FEFAF8] text-xs focus:outline-none focus:border-[#C8877A]"
            />
            <button
              type="submit"
              disabled={sending || !selectedMotherId || !messageText.trim()}
              className="px-5 py-2.5 rounded-xl bg-[#C8877A] text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Send className="w-3.5 h-3.5" /> {sending ? 'Logging...' : 'Send & Log'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
