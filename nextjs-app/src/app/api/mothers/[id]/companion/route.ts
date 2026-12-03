import { NextRequest, NextResponse } from 'next/server';
import { query } from '@/lib/mysql';
import { translateTexts, isSupportedLanguage, SupportedLanguage } from '@/lib/translator';
import { RowDataPacket } from 'mysql2';

export const dynamic = 'force-dynamic';

interface ChatTurn {
  role: 'user' | 'assistant';
  content: string;
}

function getTrimesterLabel(week: number): string {
  if (week <= 13) return 'First Trimester';
  if (week <= 27) return 'Second Trimester';
  return 'Third Trimester';
}

function generateEmpatheticFallback(params: {
  name: string;
  week: number;
  ashaName?: string | null;
  ashaPhone?: string | null;
  message: string;
}): { reply: string; isUrgent: boolean } {
  const firstName = (params.name || 'Mama').split(' ')[0];
  const week = params.week || 20;
  const trimester = getTrimesterLabel(week);
  const text = params.message.toLowerCase();

  // Check red-flag maternal safety symptoms first
  const urgentKeywords = [
    'bleeding',
    'spotting',
    'blood',
    'severe headache',
    'blurry vision',
    'blurred vision',
    'seizure',
    'fits',
    'stopped moving',
    'no movement',
    'not moving',
    'less movement',
    'water broke',
    'leaking fluid',
    'chest pain',
    'can\'t breathe',
    'trouble breathing',
    'fainting',
    'high fever',
    'hurt myself',
    'end my life',
  ];

  const isUrgent = urgentKeywords.some((kw) => text.includes(kw));
  if (isUrgent) {
    const ashaLine = params.ashaName
      ? `Please call your ASHA companion **${params.ashaName}**${params.ashaPhone ? ` (${params.ashaPhone})` : ''} or tap the **"Call / SOS"** button right away, and visit your nearest hospital without waiting.`
      : `Please contact your ASHA worker or go to your nearest maternity hospital right away so a doctor can examine you safely.`;
    return {
      isUrgent: true,
      reply: `${firstName}, thank you for telling me right away—your safety and your baby's safety come first. What you're describing needs prompt medical attention rather than waiting at home.\n\n${ashaLine}\n\nTake slow, steady breaths and have someone stay close with you while you reach out for care.`,
    };
  }

  if (/anxious|scared|worried|nervous|afraid|fear|stress|overwhelmed|cry|sad|lonely/.test(text)) {
    return {
      isUrgent: false,
      reply: `Take a slow breath, ${firstName}. It is completely natural to feel worried or overwhelmed during your ${trimester} (Week ${week})—your body and mind are carrying so much change at once.\n\nTry resting in a comfortable position on your left side, taking 4 slow breaths in and 6 breaths out, and drinking a glass of water. Would you like to tell me what is weighing on your mind most today? You are not alone in this.`,
    };
  }

  if (/tired|exhausted|sleep|fatigue|back pain|ache|sore|nausea|vomit|dizzy|cramp/.test(text)) {
    return {
      isUrgent: false,
      reply: `Your body is working extraordinarily hard growing life at Week ${week}, ${firstName}, so needing extra rest is never laziness—it is care.\n\nSmall sips of water, eating gentle small meals, resting on your left side with a pillow between your knees, and skipping heavy chores can help ease discomfort. If pain feels sharp or keeps worsening, let ${params.ashaName || 'your ASHA worker'} know right away.`,
    };
  }

  if (/food|eat|iron|ifa|diet|hungry|anemia|tablet|calcium|water/.test(text)) {
    return {
      isUrgent: false,
      reply: `Nourishing yourself at Week ${week} helps both your strength and your baby's growth, ${firstName}. Pairing your Iron & Folic Acid (IFA) tablet with vitamin-C rich foods like lemon water, amla, or oranges helps absorption, while taking it an hour apart from tea, coffee, or milk works best.\n\nSmall, steady meals with leafy greens, dals, eggs, jaggery, and clean water add up wonderfully.`,
    };
  }

  if (/baby|kick|movement|deliver|birth|labor|excited|happy|grateful|joy/.test(text)) {
    const stageNote =
      week >= 24
        ? `At Week ${week}, noticing your baby's gentle stretches and kicks is one of the sweetest ways to bond—resting calmly after a meal is a lovely time to feel those rhythms.`
        : `At Week ${week} in your ${trimester}, your baby is growing steadily day by day inside a warm, protected world you've created.`;
    return {
      isUrgent: false,
      reply: `That warmth shines through, ${firstName}. ${stageNote}\n\nCelebrate every small act of care you give yourself today—even drinking water or taking a quiet breath is an act of love for both of you.`,
    };
  }

  return {
    isUrgent: false,
    reply: `I'm right here with you, ${firstName}. At Week ${week} (${trimester}), every feeling you have deserves gentleness and patience.\n\nWhether today feels light or heavy, you are doing meaningful work every single moment. Tell me how your body is feeling today—or what's on your heart—and we'll take it one gentle step at a time.`,
  };
}

export async function POST(request: NextRequest, { params }: { params: { id: string } }) {
  try {
    const motherId = Number(params.id);
    const body = await request.json();
    const userMessage = String(body.message || '').trim();
    const rawLang = String(body.targetLang || 'en').toLowerCase();
    const targetLang: SupportedLanguage = isSupportedLanguage(rawLang) ? rawLang : 'en';
    const history: ChatTurn[] = Array.isArray(body.history) ? body.history.slice(-8) : [];

    if (!userMessage) {
      return NextResponse.json({ error: 'Message is required' }, { status: 400 });
    }

    const motherRows = await query<RowDataPacket[]>(
      `SELECT m.name, m.week, m.risk_level, m.assigned_asha_name, u.phone AS asha_phone
       FROM mothers m
       LEFT JOIN users u ON (u.id = m.assigned_asha_id OR u.name = m.assigned_asha_name) AND u.role = 'asha'
       WHERE m.id = ?
       LIMIT 1`,
      [motherId]
    );

    const mother = motherRows[0] || {
      name: 'Mother',
      week: 20,
      risk_level: 'green',
      assigned_asha_name: null,
      asha_phone: null,
    };

    const langInstructionMap: Record<SupportedLanguage, string> = {
      en: 'Respond in warm, simple English.',
      kn: 'Respond naturally and empathetically in Kannada (ಕನ್ನಡ script).',
      hi: 'Respond naturally and empathetically in Hindi (देवनागरी script).',
      ta: 'Respond naturally and empathetically in Tamil (தமிழ் script).',
      te: 'Respond naturally and empathetically in Telugu (తెలుగు script).',
    };

    const week = Number(mother.week || 20);
    const trimester = getTrimesterLabel(week);
    const ashaContact = `${mother.assigned_asha_name || 'her assigned ASHA worker'}${
      mother.asha_phone ? ` (${mother.asha_phone})` : ''
    }`;

    const systemPrompt = [
      `ROLE: You are Kannamma Companion, a deeply empathetic, calm, emotionally intelligent maternal wellness companion supporting ${mother.name} in India (Pregnancy Week ${week}, ${trimester}, risk status: ${mother.risk_level || 'green'}).`,
      `LANGUAGE: ${langInstructionMap[targetLang]}`,
      `EMOTIONAL INTELLIGENCE PROTOCOL (Follow strictly):`,
      `1. VALIDATE FIRST: Begin by warmly acknowledging and normalizing her exact emotion without judging, lecturing, or rushing past her feelings.`,
      `2. RELIEVE STRESS: When she expresses stress, fear, fatigue, loneliness, or overwhelm, guide her through one brief, calming grounding cue (e.g., resting on her left side, slow 4-second inhale / 6-second exhale, relaxing her shoulders, sipping water).`,
      `3. HELPFUL SUGGESTIONS: Offer 2-3 gentle, practical, India-relevant everyday tips suited to Week ${week} (${trimester}) — such as hydration, taking IFA after meals with lemon water (away from tea/milk), asking family for help with heavy chores, left-side pillow support, or jotting feelings in her private journal.`,
      `4. INVITE CONNECTION: Close with one warm, low-pressure question so she feels heard and supported.`,
      `STRICT BOUNDARIES:`,
      `- Keep responses concise, comforting, and human (2-3 short paragraphs, ~90-150 words). Avoid robotic formatting or medical jargon.`,
      `- NEVER diagnose medical conditions, prescribe/change medications, or advise skipping ANC checkups.`,
      `- SAFETY ESCALATION: If she mentions bleeding, severe headache, blurred vision, reduced/absent baby movements, high fever, fluid leak, chest pain, or thoughts of self-harm, immediately urge her in a calm, caring tone to call ${ashaContact}, tap Quick SOS Help, or visit the nearest hospital right away.`,
    ].join('\n');

    const fallback = generateEmpatheticFallback({
      name: String(mother.name),
      week,
      ashaName: mother.assigned_asha_name,
      ashaPhone: mother.asha_phone,
      message: userMessage,
    });

    // If red-flag symptoms detected, guarantee immediate safety response (translated to targetLang if needed)
    if (fallback.isUrgent) {
      let reply = fallback.reply;
      if (targetLang !== 'en') {
        const cleanReply = reply.replace(/\*\*/g, '');
        const translatedMap = await translateTexts([cleanReply], targetLang);
        reply = translatedMap[cleanReply] || reply;
      }
      return NextResponse.json({
        reply,
        isUrgent: true,
        provider: 'safety-escalation',
      });
    }

    // Live Gemini LLM integration with model fallback
    const geminiKey = process.env.GEMINI_API_KEY;
    if (geminiKey) {
      const contents = [
        ...history.map((h) => ({
          role: h.role === 'assistant' ? 'model' : 'user',
          parts: [{ text: h.content }],
        })),
        { role: 'user', parts: [{ text: userMessage }] },
      ];
      const geminiModels = ['gemini-3.1-flash-lite', 'gemini-3.8-flash'];
      for (const modelName of geminiModels) {
        try {
          const res = await fetch(
            `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${encodeURIComponent(geminiKey)}`,
            {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                systemInstruction: { parts: [{ text: systemPrompt }] },
                contents,
                generationConfig: {
                  temperature: 0.65,
                  maxOutputTokens: 380,
                },
              }),
              signal: AbortSignal.timeout(15000),
            }
          );
          if (res.ok) {
            const data = await res.json();
            const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
            if (text && text.trim()) {
              return NextResponse.json({
                reply: text.trim(),
                isUrgent: false,
                provider: `gemini:${modelName}`,
              });
            }
          } else {
            const errTxt = await res.text().catch(() => '');
            console.warn(`Gemini ${modelName} HTTP ${res.status}: ${errTxt.slice(0, 180)}`);
          }
        } catch (llmErr) {
          console.warn(`Gemini ${modelName} request failed:`, llmErr);
        }
      }
    }

    const openaiKey = process.env.OPENAI_API_KEY;
    if (openaiKey) {
      try {
        const res = await fetch('https://api.openai.com/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${openaiKey}`,
          },
          body: JSON.stringify({
            model: 'gpt-4o-mini',
            messages: [
              { role: 'system', content: systemPrompt },
              ...history,
              { role: 'user', content: userMessage },
            ],
            temperature: 0.7,
          }),
        });
        if (res.ok) {
          const data = await res.json();
          const text = data?.choices?.[0]?.message?.content;
          if (text) {
            return NextResponse.json({ reply: text, isUrgent: false, provider: 'openai' });
          }
        }
      } catch (llmErr) {
        console.warn('OpenAI companion fallback triggered:', llmErr);
      }
    }

    let finalReply = fallback.reply;
    if (targetLang !== 'en') {
      const translatedMap = await translateTexts([fallback.reply], targetLang);
      finalReply = translatedMap[fallback.reply] || fallback.reply;
    }

    return NextResponse.json({
      reply: finalReply,
      isUrgent: false,
      provider: 'empathetic-engine',
    });
  } catch (error) {
    console.error('POST /api/mothers/[id]/companion error:', error);
    return NextResponse.json({ error: 'Failed to generate companion response' }, { status: 500 });
  }
}
