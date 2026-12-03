import crypto from 'crypto';
import { query, execute } from '@/lib/mysql';
import { RowDataPacket } from 'mysql2';

export type SupportedLanguage = 'en' | 'kn' | 'hi' | 'ta' | 'te';

export const SUPPORTED_LANGUAGES: {
  code: SupportedLanguage;
  label: string;
  nativeLabel: string;
}[] = [
  { code: 'en', label: 'English', nativeLabel: 'English' },
  { code: 'kn', label: 'Kannada', nativeLabel: 'ಕನ್ನಡ' },
  { code: 'hi', label: 'Hindi', nativeLabel: 'हिंदी' },
  { code: 'ta', label: 'Tamil', nativeLabel: 'தமிழ்' },
  { code: 'te', label: 'Telugu', nativeLabel: 'తెలుగు' },
];

export function isSupportedLanguage(code: string | null | undefined): code is SupportedLanguage {
  return code === 'en' || code === 'kn' || code === 'hi' || code === 'ta' || code === 'te';
}

function hashText(text: string): string {
  return crypto.createHash('sha256').update(text).digest('hex');
}

/**
 * Splits long text into <= 420-char chunks along sentence boundaries
 * so external neural translation requests stay accurate and within URL limits.
 */
function splitIntoChunks(text: string, maxLen = 420): string[] {
  if (text.length <= maxLen) return [text];

  const paragraphs = text.split('\n');
  const chunks: string[] = [];

  for (let pIdx = 0; pIdx < paragraphs.length; pIdx++) {
    const para = paragraphs[pIdx];
    if (!para) {
      chunks.push('\n');
      continue;
    }
    if (para.length <= maxLen) {
      chunks.push(pIdx < paragraphs.length - 1 ? `${para}\n` : para);
      continue;
    }

    const sentences = para.match(/[^.!?]+[.!?]*\s*/g) || [para];
    let current = '';
    for (const s of sentences) {
      if (s.length > maxLen) {
        if (current) {
          chunks.push(current);
          current = '';
        }
        // Fallback word split for extremely long single sentences
        const words = s.split(/\s+/);
        let piece = '';
        for (const w of words) {
          if ((piece + ' ' + w).trim().length > maxLen) {
            if (piece) chunks.push(piece.trim());
            piece = w;
          } else {
            piece = (piece + ' ' + w).trim();
          }
        }
        if (piece) chunks.push(piece);
      } else if ((current + s).length > maxLen) {
        if (current) chunks.push(current);
        current = s;
      } else {
        current += s;
      }
    }
    if (current) {
      chunks.push(pIdx < paragraphs.length - 1 ? `${current}\n` : current);
    }
  }

  return chunks;
}

async function translateSingleChunkExternal(
  chunk: string,
  targetLang: SupportedLanguage
): Promise<{ text: string; provider: string } | null> {
  if (!chunk.trim()) return { text: chunk, provider: 'noop' };

  // 1. Optional self-hosted LibreTranslate / IndicTrans2 endpoint if configured
  const customEndpoint = process.env.TRANSLATOR_URL;
  if (customEndpoint) {
    try {
      const res = await fetch(customEndpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ q: chunk, source: 'en', target: targetLang, format: 'text' }),
        signal: AbortSignal.timeout(7000),
      });
      if (res.ok) {
        const data = await res.json();
        const translated = data?.translatedText || data?.translated?.[0];
        if (translated) return { text: String(translated), provider: 'self-hosted' };
      }
    } catch {
      // Fall through to MyMemory
    }
  }

  // 2. MyMemory Neural MT & Collaborative Translation Memory (zero-setup, open REST API)
  try {
    const emailParam = process.env.MYMEMORY_EMAIL || 'kannamma@maternalhealth.org';
    const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(
      chunk.trim()
    )}&langpair=${encodeURIComponent(`en|${targetLang}`)}&de=${encodeURIComponent(emailParam)}`;

    const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
    if (res.ok) {
      const data = await res.json();
      const translated = data?.responseData?.translatedText;
      const quotaFinished = Boolean(data?.quotaFinished);
      if (!quotaFinished && typeof translated === 'string' && translated.trim()) {
        // Preserve leading/trailing whitespace/newline formatting
        const trailingNewline = chunk.endsWith('\n') && !translated.endsWith('\n') ? '\n' : '';
        return { text: translated + trailingNewline, provider: 'mymemory' };
      }
    }
  } catch (err) {
    console.warn('MyMemory translate chunk error:', err);
  }

  return null;
}

async function translateFullText(
  text: string,
  targetLang: SupportedLanguage
): Promise<{ text: string; provider: string } | null> {
  const chunks = splitIntoChunks(text, 420);
  const results: string[] = [];
  let usedProvider = 'mymemory';

  for (const chunk of chunks) {
    if (chunk === '\n') {
      results.push('\n');
      continue;
    }
    const res = await translateSingleChunkExternal(chunk, targetLang);
    if (!res) {
      return null;
    }
    usedProvider = res.provider;
    results.push(res.text);
  }

  return { text: results.join(' '), provider: usedProvider };
}

/**
 * Translates an array of English texts into the target Indian language
 * with persistent MySQL caching (`translation_cache`).
 */
export async function translateTexts(
  texts: string[],
  targetLang: SupportedLanguage
): Promise<Record<string, string>> {
  const uniqueTexts = Array.from(
    new Set(texts.map((t) => String(t ?? '')).filter((t) => t.trim().length > 0))
  );

  const output: Record<string, string> = {};
  if (targetLang === 'en' || uniqueTexts.length === 0) {
    for (const t of uniqueTexts) output[t] = t;
    return output;
  }

  const textByHash = new Map<string, string>();
  for (const t of uniqueTexts) {
    textByHash.set(hashText(t), t);
  }

  const hashes = Array.from(textByHash.keys());

  // 1. Check MySQL cache first
  if (hashes.length > 0) {
    const placeholders = hashes.map(() => '?').join(',');
    const cachedRows = await query<RowDataPacket[]>(
      `SELECT source_hash, translated_text FROM translation_cache
       WHERE source_lang = 'en' AND target_lang = ? AND source_hash IN (${placeholders})`,
      [targetLang, ...hashes]
    );
    for (const row of cachedRows) {
      const original = textByHash.get(String(row.source_hash));
      if (original) {
        output[original] = String(row.translated_text);
      }
    }
  }

  const missingTexts = uniqueTexts.filter((t) => !(t in output));
  if (missingTexts.length === 0) {
    return output;
  }

  // 2. Translate cache misses with controlled concurrency (4 at a time)
  const concurrency = 4;
  for (let i = 0; i < missingTexts.length; i += concurrency) {
    const batch = missingTexts.slice(i, i + concurrency);
    await Promise.all(
      batch.map(async (src) => {
        const res = await translateFullText(src, targetLang);
        if (res && res.text) {
          output[src] = res.text;
          try {
            await execute(
              `INSERT INTO translation_cache (source_hash, source_lang, target_lang, source_text, translated_text, provider)
               VALUES (?, 'en', ?, ?, ?, ?)
               ON DUPLICATE KEY UPDATE translated_text = VALUES(translated_text), provider = VALUES(provider)`,
              [hashText(src), targetLang, src, res.text, res.provider]
            );
          } catch (dbErr) {
            console.warn('translation_cache insert skipped:', dbErr);
          }
        } else {
          // Graceful fallback without polluting cache
          output[src] = src;
        }
      })
    );
  }

  return output;
}
