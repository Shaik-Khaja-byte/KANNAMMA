'use client';

import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useRef,
  useCallback,
} from 'react';
import { Globe, Loader2 } from 'lucide-react';

export type LiveLang = 'en' | 'kn' | 'hi' | 'ta' | 'te';

export const LIVE_LANGUAGES: {
  code: LiveLang;
  label: string;
  nativeLabel: string;
}[] = [
  { code: 'en', label: 'English', nativeLabel: 'English' },
  { code: 'kn', label: 'Kannada', nativeLabel: 'ಕನ್ನಡ' },
  { code: 'hi', label: 'Hindi', nativeLabel: 'हिंदी' },
  { code: 'ta', label: 'Tamil', nativeLabel: 'தமிழ்' },
  { code: 'te', label: 'Telugu', nativeLabel: 'తెలుగు' },
];

interface LiveTranslationContextValue {
  lang: LiveLang;
  setLang: (lang: LiveLang) => void;
  tr: (text: string) => string;
  isTranslating: boolean;
}

const LiveTranslationContext = createContext<LiveTranslationContextValue>({
  lang: 'en',
  setLang: () => {},
  tr: (text: string) => text,
  isTranslating: false,
});

const STORAGE_KEY = 'kannamma-live-lang';

export function LiveTranslationProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<LiveLang>('en');
  const [cache, setCache] = useState<Record<string, Record<string, string>>>({});
  const [isTranslating, setIsTranslating] = useState(false);

  const cacheRef = useRef(cache);
  cacheRef.current = cache;

  const langRef = useRef(lang);
  langRef.current = lang;

  const pendingQueueRef = useRef<Set<string>>(new Set());
  const inFlightRef = useRef<Set<string>>(new Set());
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY) as LiveLang | null;
      if (saved && LIVE_LANGUAGES.some((l) => l.code === saved)) {
        setLangState(saved);
      }
    } catch {
      // Ignore storage unavailable
    }
  }, []);

  const setLang = useCallback((nextLang: LiveLang) => {
    setLangState(nextLang);
    try {
      localStorage.setItem(STORAGE_KEY, nextLang);
    } catch {
      // Ignore
    }
  }, []);

  const flushQueue = useCallback(async () => {
    const targetLang = langRef.current;
    if (targetLang === 'en' || pendingQueueRef.current.size === 0) return;

    const allQueued = Array.from(pendingQueueRef.current);
    pendingQueueRef.current.clear();

    // Filter out any already resolved or in-flight strings
    const toFetch = allQueued.filter((txt) => {
      const key = `${targetLang}::${txt}`;
      return !cacheRef.current[targetLang]?.[txt] && !inFlightRef.current.has(key);
    });

    if (toFetch.length === 0) return;

    for (const txt of toFetch) {
      inFlightRef.current.add(`${targetLang}::${txt}`);
    }

    setIsTranslating(true);
    try {
      // Send in chunks of up to 45 unique strings per request
      for (let i = 0; i < toFetch.length; i += 45) {
        const batch = toFetch.slice(i, i + 45);
        const res = await fetch('/api/translate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ targetLang, texts: batch }),
        });
        if (res.ok) {
          const data = await res.json();
          const map: Record<string, string> = data?.translations || {};
          setCache((prev) => ({
            ...prev,
            [targetLang]: {
              ...(prev[targetLang] || {}),
              ...map,
            },
          }));
        }
      }
    } catch (err) {
      console.warn('Batch translation failed:', err);
    } finally {
      for (const txt of toFetch) {
        inFlightRef.current.delete(`${targetLang}::${txt}`);
      }
      setIsTranslating(false);
    }
  }, []);

  const tr = useCallback(
    (text: string): string => {
      if (!text || lang === 'en') return text;
      const trimmed = text.trim();
      if (!trimmed) return text;

      const hit = cache[lang]?.[trimmed];
      if (hit) return hit;

      const flightKey = `${lang}::${trimmed}`;
      if (!inFlightRef.current.has(flightKey) && !pendingQueueRef.current.has(trimmed)) {
        pendingQueueRef.current.add(trimmed);
        if (timerRef.current) clearTimeout(timerRef.current);
        timerRef.current = setTimeout(() => {
          flushQueue();
        }, 40);
      }

      return text;
    },
    [lang, cache, flushQueue]
  );

  return (
    <LiveTranslationContext.Provider value={{ lang, setLang, tr, isTranslating }}>
      {children}
    </LiveTranslationContext.Provider>
  );
}

export function useLiveTranslation() {
  return useContext(LiveTranslationContext);
}

export function LanguageSwitcher({ compact = false }: { compact?: boolean }) {
  const { lang, setLang, isTranslating } = useLiveTranslation();

  return (
    <div className="inline-flex items-center gap-1.5 bg-white border border-[#C8877A]/25 rounded-full px-3 py-1.5 shadow-sm">
      {isTranslating ? (
        <Loader2 className="w-3.5 h-3.5 text-[#C8877A] animate-spin shrink-0" />
      ) : (
        <Globe className="w-3.5 h-3.5 text-[#C8877A] shrink-0" />
      )}
      {!compact && (
        <span className="text-[11px] font-medium text-[#8A7A82] hidden sm:inline">
          Language:
        </span>
      )}
      <select
        aria-label="Select regional language"
        value={lang}
        onChange={(e) => setLang(e.target.value as LiveLang)}
        className="bg-transparent text-xs font-semibold text-[#2A1525] focus:outline-none cursor-pointer pr-1"
      >
        {LIVE_LANGUAGES.map((l) => (
          <option key={l.code} value={l.code}>
            {l.nativeLabel} {l.code !== 'en' ? `(${l.label})` : ''}
          </option>
        ))}
      </select>
    </div>
  );
}
