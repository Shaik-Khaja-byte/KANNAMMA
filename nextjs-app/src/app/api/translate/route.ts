import { NextRequest, NextResponse } from 'next/server';
import { translateTexts, isSupportedLanguage } from '@/lib/translator';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const targetLang = String(body.targetLang || 'en').toLowerCase();
    const rawTexts: unknown[] = Array.isArray(body.texts)
      ? body.texts
      : typeof body.text === 'string'
      ? [body.text]
      : [];

    if (!isSupportedLanguage(targetLang)) {
      return NextResponse.json(
        { error: 'Unsupported target language. Supported: en, kn, hi, ta, te' },
        { status: 400 }
      );
    }

    const texts = rawTexts
      .filter((t): t is string => typeof t === 'string' && t.trim().length > 0)
      .slice(0, 60);

    const translations = await translateTexts(texts, targetLang);

    return NextResponse.json({
      targetLang,
      translations,
    });
  } catch (error) {
    console.error('POST /api/translate error:', error);
    return NextResponse.json({ error: 'Translation failed' }, { status: 500 });
  }
}
