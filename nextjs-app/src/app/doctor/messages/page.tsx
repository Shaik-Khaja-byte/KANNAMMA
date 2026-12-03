'use client';

import React, { useState, useEffect, useMemo, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { useLanguage } from '../components/LanguageContext';
import { useDoctorData } from '../components/DoctorDataContext';
import { Send, CheckCheck } from 'lucide-react';

function CommunicationChat() {
  const { t } = useLanguage();
  const { messages, sendMessage, assignedPatients } = useDoctorData();
  const searchParams = useSearchParams();

  // Dynamically derive ASHA liaison threads from appointed mothers (+ ANC coordinator)
  const threads = useMemo(() => {
    const map = new Map<string, { name: string; type: 'asha' | 'anc'; desc: string }>();
    for (const p of assignedPatients) {
      const asha = (p.asha_name || '').trim();
      if (asha && !map.has(asha)) {
        map.set(asha, {
          name: asha,
          type: 'asha',
          desc: `Referring ASHA Worker (${p.village || 'Field Sector'})`,
        });
      }
    }
    if (!map.has('Kannamma ANC Hub')) {
      map.set('Kannamma ANC Hub', {
        name: 'Kannamma ANC Hub',
        type: 'anc',
        desc: 'Regional ANC Coordinator & Referral Desk',
      });
    }
    return Array.from(map.values());
  }, [assignedPatients]);

  const queryRecipient = searchParams.get('recipient') || '';
  const [activeRecipient, setActiveRecipient] = useState(queryRecipient || '');
  const [inputText, setInputText] = useState('');

  useEffect(() => {
    if (queryRecipient) {
      setActiveRecipient(queryRecipient);
    } else if (!activeRecipient && threads.length > 0) {
      setActiveRecipient(threads[0].name);
    }
  }, [queryRecipient, activeRecipient, threads]);

  const currentRecipient = threads.find((th) => th.name === activeRecipient) || threads[0];
  const threadMessages = messages.filter((m) => m.recipientName === currentRecipient?.name);

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputText.trim() || !currentRecipient) return;
    sendMessage(
      currentRecipient.name.toLowerCase().replace(/\s+/g, ''),
      currentRecipient.name,
      currentRecipient.type,
      inputText.trim()
    );
    setInputText('');
  };

  const sendTemplate = (text: string) => {
    if (!currentRecipient) return;
    sendMessage(
      currentRecipient.name.toLowerCase().replace(/\s+/g, ''),
      currentRecipient.name,
      currentRecipient.type,
      text
    );
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-3xl font-bold text-[#2A1525] tracking-tight">
          {t('messages')}
        </h1>
        <p className="text-sm text-[#2A1525]/60 font-sans font-medium mt-1">
          Coordinate care instructions directly with referring ASHA field workers and ANC hubs
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start h-[550px]">
        <div className="bg-[#FFFFFF] border border-[#C8877A]/10 rounded-xl shadow-sm h-full overflow-y-auto flex flex-col">
          <div className="p-4 border-b border-[#C8877A]/10 bg-[#FEFAF8]">
            <h4 className="font-serif font-bold text-[#2A1525]">Active Liaison Channels</h4>
            <span className="text-[10px] text-[#2A1525]/50 font-bold uppercase tracking-wider block mt-0.5">
              Referring ASHA Contacts ({threads.length})
            </span>
          </div>

          <div className="divide-y divide-[#C8877A]/5 flex-1 overflow-y-auto">
            {threads.map((item) => {
              const active = item.name === currentRecipient?.name;
              const lastMsg = messages.filter((m) => m.recipientName === item.name).slice(-1)[0];

              return (
                <button
                  key={item.name}
                  onClick={() => setActiveRecipient(item.name)}
                  className={`w-full text-left p-4 transition flex items-center space-x-3 ${
                    active ? 'bg-[#C8877A]/10 border-l-4 border-[#C8877A]' : 'hover:bg-[#FEFAF8]/40'
                  }`}
                >
                  <div
                    className={`h-9 w-9 rounded-full flex items-center justify-center border font-bold text-xs ${
                      item.type === 'asha'
                        ? 'bg-rose-50 text-[#C8877A] border-[#C8877A]/20'
                        : 'bg-purple-50 text-[#8C6B9E] border-[#C4A8D4]/20'
                    }`}
                  >
                    {item.name
                      .split(' ')
                      .map((n) => n[0])
                      .join('')
                      .slice(0, 2)}
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-xs text-[#2A1525] truncate">{item.name}</span>
                      <span className="text-[9px] uppercase text-[#2A1525]/50 font-bold tracking-wider">
                        {item.type}
                      </span>
                    </div>
                    <p className="text-[10px] text-[#2A1525]/60 truncate mt-0.5">
                      {lastMsg ? lastMsg.content : item.desc}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-2 bg-[#FFFFFF] border border-[#C8877A]/10 rounded-xl shadow-sm h-full overflow-hidden flex flex-col">
          <div className="p-4 border-b border-[#C8877A]/10 bg-[#FEFAF8] flex items-center justify-between">
            <div>
              <h4 className="font-serif font-bold text-xs text-[#2A1525]">
                {currentRecipient?.name}
              </h4>
              <p className="text-[9px] text-[#2A1525]/50 font-semibold uppercase">
                {currentRecipient?.desc}
              </p>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-[#FEFAF8]/30">
            {threadMessages.length === 0 ? (
              <div className="py-16 text-center text-xs text-[#8A7A82]">
                No messages logged with {currentRecipient?.name} yet. Send care instructions below.
              </div>
            ) : (
              threadMessages.map((msg) => {
                const isDoctor = msg.sender === 'doctor';
                return (
                  <div key={msg.id} className={`flex ${isDoctor ? 'justify-end' : 'justify-start'}`}>
                    <div
                      className={`max-w-xs md:max-w-md rounded-xl p-3.5 text-xs shadow-sm space-y-1.5 ${
                        isDoctor
                          ? 'bg-[#2A1525] text-white'
                          : 'bg-white border border-[#C8877A]/20 text-[#2A1525]'
                      }`}
                    >
                      <p className="leading-relaxed">{msg.content}</p>
                      <div className="flex items-center justify-end gap-1 text-[9px] opacity-65">
                        <span>{msg.timestamp}</span>
                        {isDoctor && <CheckCheck className="w-3 h-3" />}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          <div className="p-3 border-t border-[#C8877A]/10 bg-white space-y-2">
            <div className="flex flex-wrap gap-1.5">
              {[
                'Check mother BP daily and report if >= 140/90',
                'Ensure IFA & Calcium tablet compliance this week',
                'Schedule immediate referral transport to hospital',
              ].map((tpl) => (
                <button
                  key={tpl}
                  type="button"
                  onClick={() => sendTemplate(tpl)}
                  className="text-[10px] px-2.5 py-1 rounded-full bg-[#FEFAF8] border border-[#C8877A]/20 text-[#2A1525] hover:bg-[#F5E8E6] cursor-pointer"
                >
                  + {tpl}
                </button>
              ))}
            </div>

            <form onSubmit={handleSend} className="flex gap-2">
              <input
                type="text"
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                placeholder={`Message ${currentRecipient?.name || 'liaison'}...`}
                className="flex-1 px-3.5 py-2 text-xs rounded-lg border border-[#C8877A]/20 bg-[#FEFAF8] focus:outline-none focus:border-[#C8877A]"
              />
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-[#C8877A] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" /> Send
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function DoctorMessagesPage() {
  return (
    <Suspense fallback={<div className="py-12 text-center text-xs text-[#8A7A82]">Loading liaison channels...</div>}>
      <CommunicationChat />
    </Suspense>
  );
}
