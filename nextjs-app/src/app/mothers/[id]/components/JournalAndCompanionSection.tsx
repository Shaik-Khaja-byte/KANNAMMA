'use client';

import React, { useState } from 'react';
import {
  BookHeart,
  MessageCircleHeart,
  Send,
  Trash2,
  Loader2,
  Sparkles,
  AlertTriangle,
  Lock,
} from 'lucide-react';
import { useLiveTranslation } from '@/components/LiveTranslationContext';

export interface JournalEntryRow {
  id: number;
  mother_id: number | null;
  date: string;
  mood: string | null;
  text: string;
  symptoms: string | null;
  created_at: string;
}

interface CompanionTurn {
  role: 'user' | 'assistant';
  content: string;
  isUrgent?: boolean;
}

const MOOD_OPTIONS = [
  { label: 'Grateful', emoji: '🌸' },
  { label: 'Joyful', emoji: '✨' },
  { label: 'Hopeful', emoji: '🌷' },
  { label: 'Tired', emoji: '🌙' },
  { label: 'Anxious', emoji: '💭' },
];

const COMFORT_TAGS = ['Good Sleep', 'Gentle Kicks', 'Fatigue', 'Mild Swelling', 'Heartburn', 'Peaceful Walk'];

const STARTER_PROMPTS = [
  "I'm feeling a bit anxious about delivery",
  "I'm very tired today, is that normal?",
  'Tell me something comforting for my baby & me',
  'How can I remember my iron tablet easily?',
];

interface JournalAndCompanionProps {
  motherId: number;
  motherName: string;
  week: number;
  todayStr: string;
  initialEntries: JournalEntryRow[];
}

function parseSymptoms(raw: string | null): string[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export default function JournalAndCompanionSection({
  motherId,
  motherName,
  week,
  todayStr,
  initialEntries,
}: JournalAndCompanionProps) {
  const { lang, tr } = useLiveTranslation();
  const firstName = motherName.split(' ')[0] || motherName;

  // Journal state
  const [entries, setEntries] = useState<JournalEntryRow[]>(initialEntries);
  const [mood, setMood] = useState<string>('Grateful');
  const [journalText, setJournalText] = useState('');
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [savingJournal, setSavingJournal] = useState(false);

  // Companion chat state
  const [messages, setMessages] = useState<CompanionTurn[]>([
    {
      role: 'assistant',
      content: `Hello ${firstName} 💛 I'm your Kannamma Emotional Support Companion. At Week ${week}, your feelings matter just as much as your vitals. Tell me how your heart or body feels today—I'm here to listen gently without judgment.`,
    },
  ]);
  const [chatInput, setChatInput] = useState('');
  const [chatLoading, setChatLoading] = useState(false);

  const toggleTag = (tag: string) => {
    setSelectedTags((prev) => (prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]));
  };

  const handleSaveJournal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!journalText.trim()) return;
    setSavingJournal(true);
    try {
      const res = await fetch('/api/journal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mother_id: motherId,
          date: todayStr,
          mood,
          text: journalText.trim(),
          symptoms: selectedTags,
        }),
      });
      if (res.ok) {
        const created = await res.json();
        setEntries((prev) => [created, ...prev]);
        setJournalText('');
        setSelectedTags([]);
      }
    } catch (err) {
      console.error('Failed to save journal entry:', err);
    } finally {
      setSavingJournal(false);
    }
  };

  const handleDeleteEntry = async (entryId: number) => {
    try {
      const res = await fetch(`/api/journal?id=${entryId}`, { method: 'DELETE' });
      if (res.ok) {
        setEntries((prev) => prev.filter((e) => e.id !== entryId));
      }
    } catch (err) {
      console.error('Failed to delete journal entry:', err);
    }
  };

  const sendCompanionMessage = async (textToSend: string) => {
    const clean = textToSend.trim();
    if (!clean || chatLoading) return;

    const nextHistory = [...messages, { role: 'user' as const, content: clean }];
    setMessages(nextHistory);
    setChatInput('');
    setChatLoading(true);

    try {
      const res = await fetch(`/api/mothers/${motherId}/companion`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: clean,
          targetLang: lang,
          history: nextHistory.map(({ role, content }) => ({ role, content })),
        }),
      });
      if (res.ok) {
        const data = await res.json();
        setMessages((prev) => [
          ...prev,
          { role: 'assistant', content: data.reply, isUrgent: Boolean(data.isUrgent), alreadyTranslated: lang !== 'en' } as CompanionTurn & { alreadyTranslated?: boolean },
        ]);
      } else {
        setMessages((prev) => [
          ...prev,
          {
            role: 'assistant',
            content: `I'm still right here with you, ${firstName}. Let's try taking one calm breath together, and please send your message again in a moment.`,
          },
        ]);
      }
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: `I had a momentary connection hiccup, ${firstName}, but you're never alone. If you need medical help right away, please call your ASHA worker using the quick button above.`,
        },
      ]);
    } finally {
      setChatLoading(false);
    }
  };

  return (
    <section id="journal-companion" className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* Left: Private Pregnancy Journal */}
      <div className="lg:col-span-6 bg-white/95 rounded-3xl border border-[#C8877A]/20 shadow-sm overflow-hidden flex flex-col">
        <div className="bg-gradient-to-r from-[#FDF2F0] to-[#FEFAF8] px-6 py-5 border-b border-[#C8877A]/15 flex items-center justify-between">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#9E5D52]">
              <BookHeart className="w-4 h-4" />
              <span>{tr('Private Pregnancy Journal')}</span>
            </div>
            <h2 className="font-serif text-xl font-semibold text-[#2A1525] mt-1">
              {tr('Your Thoughts, Moments & Reflections')}
            </h2>
          </div>
          <span className="inline-flex items-center gap-1 text-[10px] font-mono px-2.5 py-1 rounded-full bg-white border border-[#C8877A]/20 text-[#8A7A82]">
            <Lock className="w-3 h-3 text-[#C8877A]" /> {tr('Saved to Profile')}
          </span>
        </div>

        <div className="p-6 space-y-5 flex-1 flex flex-col">
          <form onSubmit={handleSaveJournal} className="space-y-3.5 bg-[#FEFAF8] border border-[#C8877A]/15 rounded-2xl p-4">
            {/* Mood selector */}
            <div className="space-y-1.5">
              <label className="text-[11px] font-semibold text-[#8A7A82] uppercase tracking-wider">
                {tr('How are you feeling today?')}
              </label>
              <div className="flex flex-wrap gap-1.5">
                {MOOD_OPTIONS.map((opt) => (
                  <button
                    key={opt.label}
                    type="button"
                    onClick={() => setMood(opt.label)}
                    className={`text-xs px-3 py-1.5 rounded-full border transition-all cursor-pointer flex items-center gap-1.5 ${
                      mood === opt.label
                        ? 'bg-[#2A1525] text-white border-[#2A1525] shadow-sm'
                        : 'bg-white text-[#2A1525] border-[#C8877A]/20 hover:border-[#C8877A]'
                    }`}
                  >
                    <span>{opt.emoji}</span>
                    <span>{tr(opt.label)}</span>
                  </button>
                ))}
              </div>
            </div>

            <textarea
              required
              rows={3}
              value={journalText}
              onChange={(e) => setJournalText(e.target.value)}
              placeholder={tr(`Write a quiet note to yourself or your baby, ${firstName}...`)}
              className="w-full text-xs sm:text-sm bg-white border border-[#C8877A]/20 rounded-xl p-3 text-[#2A1525] placeholder-[#8A7A82] focus:outline-none focus:border-[#C8877A] resize-none"
            />

            {/* Optional comfort tags */}
            <div className="flex flex-wrap gap-1.5">
              {COMFORT_TAGS.map((tag) => {
                const active = selectedTags.includes(tag);
                return (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => toggleTag(tag)}
                    className={`text-[10px] font-medium px-2.5 py-1 rounded-lg border transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#F5E8E6] text-[#9E5D52] border-[#C8877A]'
                        : 'bg-white text-[#8A7A82] border-[#C8877A]/15'
                    }`}
                  >
                    {tr(tag)}
                  </button>
                );
              })}
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={savingJournal || !journalText.trim()}
                className="inline-flex items-center gap-1.5 bg-[#2A1525] hover:bg-[#3A1D33] text-white text-xs font-semibold px-4 py-2 rounded-xl disabled:opacity-50 cursor-pointer"
              >
                {savingJournal ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5 text-[#E8B4AC]" />}
                <span>{tr('Save Journal Entry')}</span>
              </button>
            </div>
          </form>

          {/* Saved entries timeline */}
          <div className="space-y-3 max-h-[340px] overflow-y-auto pr-1">
            {entries.length === 0 ? (
              <div className="text-center py-8 bg-[#FEFAF8] rounded-2xl border border-dashed border-[#C8877A]/25 text-xs text-[#8A7A82]">
                {tr('No journal reflections yet. Your very first note will be safely saved right here.')}
              </div>
            ) : (
              entries.map((entry) => {
                const tags = parseSymptoms(entry.symptoms);
                const moodObj = MOOD_OPTIONS.find((m) => m.label.toLowerCase() === (entry.mood || '').toLowerCase());
                return (
                  <div
                    key={entry.id}
                    className="bg-[#FEFAF8] border border-[#C8877A]/15 rounded-2xl p-4 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-[#F5E8E6] text-[#9E5D52]">
                          {moodObj ? `${moodObj.emoji} ` : ''}{tr(entry.mood || 'Reflection')}
                        </span>
                        <span className="text-[10px] font-mono text-[#8A7A82]">
                          {entry.date}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteEntry(entry.id)}
                        aria-label="Delete journal entry"
                        className="text-[#8A7A82] hover:text-rose-600 p-1 rounded-lg cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <p className="text-xs sm:text-sm text-[#2A1525] leading-relaxed whitespace-pre-line">
                      {tr(entry.text)}
                    </p>
                    {tags.length > 0 && (
                      <div className="flex flex-wrap gap-1 pt-0.5">
                        {tags.map((t) => (
                          <span
                            key={t}
                            className="text-[10px] bg-white border border-[#C8877A]/15 text-[#8A7A82] px-2 py-0.5 rounded-md"
                          >
                            {tr(t)}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* Right: Emotional Support Companion Chatbot */}
      <div className="lg:col-span-6 bg-white/95 rounded-3xl border border-[#C8877A]/20 shadow-sm overflow-hidden flex flex-col">
        <div className="bg-gradient-to-r from-[#2A1525] to-[#3E2036] text-[#FEFAF8] px-6 py-5 flex items-center justify-between">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#E8B4AC]">
              <MessageCircleHeart className="w-4 h-4" />
              <span>{tr('Emotional Support Companion')}</span>
            </div>
            <h2 className="font-serif text-xl font-semibold mt-1">
              {tr('Talk Anytime — Gentle Care Without Judgment')}
            </h2>
          </div>
          <span className="inline-flex items-center gap-1.5 text-[10px] font-mono px-2.5 py-1 rounded-full bg-emerald-500/20 text-emerald-200 border border-emerald-400/30">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
            {tr('Ready')}
          </span>
        </div>

        <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
          {/* Quick starter chips */}
          <div className="flex flex-wrap gap-1.5">
            {STARTER_PROMPTS.map((prompt) => (
              <button
                key={prompt}
                type="button"
                disabled={chatLoading}
                onClick={() => sendCompanionMessage(prompt)}
                className="text-[11px] bg-[#FEFAF8] hover:bg-[#FDF2F0] text-[#2A1525] border border-[#C8877A]/20 px-2.5 py-1.5 rounded-full transition-colors cursor-pointer"
              >
                {tr(prompt)}
              </button>
            ))}
          </div>

          {/* Messages feed */}
          <div className="flex-1 min-h-[280px] max-h-[360px] overflow-y-auto space-y-3 bg-[#FEFAF8]/70 border border-[#C8877A]/10 rounded-2xl p-4">
            {messages.map((msg, idx) => {
              const alreadyTranslated = (msg as CompanionTurn & { alreadyTranslated?: boolean }).alreadyTranslated;
              return (
                <div
                  key={idx}
                  className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[85%] rounded-2xl px-4 py-3 text-xs sm:text-sm leading-relaxed whitespace-pre-line ${
                      msg.role === 'user'
                        ? 'bg-[#2A1525] text-[#FEFAF8] rounded-tr-none'
                        : msg.isUrgent
                        ? 'bg-rose-50 border border-rose-300 text-rose-950 rounded-tl-none'
                        : 'bg-white border border-[#C8877A]/20 text-[#2A1525] rounded-tl-none shadow-sm'
                    }`}
                  >
                    {msg.isUrgent && (
                      <div className="flex items-center gap-1.5 text-[11px] font-bold text-rose-700 mb-1">
                        <AlertTriangle className="w-3.5 h-3.5" />
                        <span>{tr('Important Safety Guidance')}</span>
                      </div>
                    )}
                    {alreadyTranslated ? msg.content : tr(msg.content)}
                  </div>
                </div>
              );
            })}
            {chatLoading && (
              <div className="flex justify-start">
                <div className="bg-white border border-[#C8877A]/20 rounded-2xl rounded-tl-none px-4 py-2.5 text-xs text-[#8A7A82] inline-flex items-center gap-2">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-[#C8877A]" />
                  <span>{tr('Listening thoughtfully...')}</span>
                </div>
              </div>
            )}
          </div>

          {/* Input */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendCompanionMessage(chatInput);
            }}
            className="flex gap-2"
          >
            <input
              type="text"
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder={tr(`Share how you feel or ask a question, ${firstName}...`)}
              className="flex-1 bg-[#FEFAF8] border border-[#C8877A]/20 rounded-2xl px-4 py-2.5 text-xs sm:text-sm text-[#2A1525] placeholder-[#8A7A82] focus:outline-none focus:border-[#C8877A]"
            />
            <button
              type="submit"
              disabled={chatLoading || !chatInput.trim()}
              className="bg-[#C8877A] hover:bg-[#b57669] text-white px-4 py-2.5 rounded-2xl transition-colors disabled:opacity-50 cursor-pointer flex items-center gap-1.5 text-xs font-semibold"
            >
              <Send className="w-4 h-4" />
              <span className="hidden sm:inline">{tr('Send')}</span>
            </button>
          </form>
        </div>
      </div>
    </section>
  );
}
