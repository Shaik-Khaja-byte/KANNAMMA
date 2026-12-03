import { HybridRiskResult } from '@/lib/clinicalRiskEngine';

export interface TextbookPassage {
  id: string;
  book: string;
  section: string;
  page: string;
  conditionTag: string;
  keywords: string[];
  excerpt: string;
  clinicalAction: string;
}

export interface RagCitation {
  book: string;
  section: string;
  page: string;
  excerpt: string;
}

export interface ObstetricRagAssessment {
  suspectedConditions: string[];
  guidelineBullets: string[];
  citations: RagCitation[];
  analyzedAt: string;
  provider: string;
}

/**
 * Curated Obstetric Textbook & Clinical Guideline Corpus
 * (DC Dutta's Textbook of Obstetrics, Williams Obstetrics, WHO ANC Guidelines, MoHFW RMNCH+A)
 */
const OBSTETRIC_CORPUS: TextbookPassage[] = [
  {
    id: 'dutta-pih-preeclampsia',
    book: "DC Dutta's Textbook of Obstetrics (9th Ed.)",
    section: 'Ch. 18 — Hypertensive Disorders in Pregnancy',
    page: 'pp. 207–215',
    conditionTag: 'Gestational Hypertension / Pre-eclampsia',
    keywords: [
      'bp', 'hypertension', '140', '90', '130', '85', 'headache', 'blurred vision',
      'vision', 'epigastric', 'edema', 'swelling', 'proteinuria', 'pre-eclampsia',
      'systolic rise', 'rapid weight',
    ],
    excerpt:
      'Gestational hypertension is defined as BP >= 140/90 mmHg on two occasions at least 4 hours apart after 20 weeks of gestation. Appearance of proteinuria, severe frontal headache, visual disturbances (scotoma/blurring), or epigastric/right-upper-quadrant pain indicates progression toward severe pre-eclampsia or impending eclampsia requiring urgent magnesium sulfate evaluation and delivery planning.',
    clinicalAction:
      'Order urgent urine dipstick/24h protein, CBC (platelets), LFT/RFT; monitor BP 4-hourly and counsel on eclampsia warning signs.',
  },
  {
    id: 'williams-bp-velocity',
    book: 'Williams Obstetrics (26th Ed.)',
    section: 'Ch. 40 — Gestational Hypertension & Preeclampsia Syndrome',
    page: 'pp. 688–695',
    conditionTag: 'Rising BP Trajectory / Occult Pre-eclampsia',
    keywords: [
      'bp rise', 'systolic', 'diastolic', 'weight gain', 'edema', 'swelling',
      'previous pre-eclampsia', 'borderline', 'trajectory',
    ],
    excerpt:
      'Even before crossing the 140/90 mmHg diagnostic threshold, a rapid longitudinal rise in systolic BP (>= 15–30 mmHg) or abrupt weight gain (> 1 kg/week) from third-trimester fluid retention warrants heightened surveillance for evolving preeclampsia syndrome.',
    clinicalAction:
      'Increase ANC follow-up frequency to weekly BP + urine protein checks; review baseline booking BP and fetal growth.',
  },
  {
    id: 'mohfw-anemia-mukt',
    book: 'MoHFW RMNCH+A / Anemia Mukt Bharat Operational Guidelines',
    section: 'Maternal Anemia Screening & Management Protocol',
    page: 'Sec. 3.2, pp. 18–24',
    conditionTag: 'Maternal Iron-Deficiency Anemia',
    keywords: [
      'hb', 'hemoglobin', 'anemia', 'fatigue', 'dizziness', 'breathlessness',
      'pallor', 'ifa', 'irregular', 'not started', 'previous severe anemia',
    ],
    excerpt:
      'Mild anemia (Hb 10.0–10.9 g/dL) and moderate anemia (Hb 7.0–9.9 g/dL) require therapeutic oral Iron & Folic Acid (2 tablets/day) with repeat Hb after 4 weeks. Severe anemia (Hb < 7.0 g/dL) or symptomatic anemia with breathlessness/dizziness requires immediate FRU/hospital referral for IV iron sucrose or packed red cell transfusion.',
    clinicalAction:
      'Verify Hb trajectory, prescribe therapeutic IFA or IV iron sucrose (if Hb < 8 g/dL in 2nd/3rd trimester), and screen for hookworm/dietary deficits.',
  },
  {
    id: 'who-gdm-screening',
    book: 'WHO Recommendations on Antenatal Care & DIPSI Guidelines',
    section: 'Hyperglycemia in Pregnancy (GDM Screening)',
    page: 'B.1.7, pp. 49–53',
    conditionTag: 'Gestational Diabetes Mellitus (GDM)',
    keywords: [
      'glucose', 'sugar', 'gdm', 'diabetes', '140', 'urine sugar', 'polyuria', 'thirst',
    ],
    excerpt:
      'A 2-hour plasma glucose >= 140 mg/dL (DIPSI single-step 75g OGTT) diagnoses Gestational Diabetes Mellitus in Indian antenatal settings. Uncontrolled maternal hyperglycemia increases risks of macrosomia, polyhydramnios, neonatal hypoglycemia, and pre-eclampsia.',
    clinicalAction:
      'Initiate Medical Nutrition Therapy (MNT) with 2-week fasting/post-prandial glucose monitoring; start insulin/metformin per OB protocol if uncontrolled.',
  },
  {
    id: 'dutta-aph-bleeding',
    book: "DC Dutta's Textbook of Obstetrics (9th Ed.)",
    section: 'Ch. 19 — Antepartum Hemorrhage (Placenta Previa / Abruption)',
    page: 'pp. 224–236',
    conditionTag: 'Antepartum / Early Pregnancy Hemorrhage',
    keywords: [
      'bleeding', 'spotting', 'vaginal bleeding', 'hemorrhage', 'abdominal pain',
      'previous c-section', 'scar', 'miscarriage',
    ],
    excerpt:
      'Any vaginal bleeding after 20 weeks (antepartum hemorrhage) is an obstetric emergency until placenta previa or placental abruption is excluded by ultrasound. Painful bleeding with uterine tenderness suggests abruption; painless bright bleeding—especially with prior C-section—raises suspicion for placenta previa.',
    clinicalAction:
      'Do NOT perform digital vaginal examination; arrange immediate FRU/hospital transfer, IV access, blood grouping/cross-match, and bedside ultrasound.',
  },
  {
    id: 'williams-fetal-surveillance',
    book: 'Williams Obstetrics (26th Ed.)',
    section: 'Ch. 20 — Antepartum Fetal Assessment',
    page: 'pp. 377–384',
    conditionTag: 'Suspected Fetal Compromise / Reduced Movements',
    keywords: [
      'fetal movement', 'reduced', 'absent', 'fhr', 'kick', 'stillbirth', 'previous miscarriage',
    ],
    excerpt:
      'Maternal perception of decreased or absent fetal movements after 24–28 weeks precedes fetal compromise in a significant proportion of adverse outcomes. Prompt evaluation with fetal heart auscultation, Non-Stress Test (NST), and Biophysical Profile (BPP) is mandatory.',
    clinicalAction:
      'Perform immediate FHR auscultation + urgent NST / Doppler ultrasound; escalate to emergency ward if FHR < 110 or > 160 bpm.',
  },
  {
    id: 'mohfw-hyperemesis-sepsis',
    book: 'MoHFW Dakshata & Maternal Sepsis Clinical Pocketbook',
    section: 'Fever, Sepsis & Persistent Vomiting in Pregnancy',
    page: 'pp. 31–38',
    conditionTag: 'Maternal Febrile Illness / Hyperemesis Gravidarum',
    keywords: [
      'fever', 'chills', 'infection', 'vomiting', 'hyperemesis', 'dehydration', 'uti',
    ],
    excerpt:
      'High fever with chills in pregnancy requires prompt exclusion of urinary tract infection/pyelonephritis, malaria, dengue, or chorioamnionitis to prevent preterm labor and maternal sepsis. Persistent vomiting preventing oral fluid intake warrants assessment for ketonuria and IV hydration with thiamine.',
    clinicalAction:
      'Check temperature, urine routine/culture, malaria/CBC, and hydration/ketones; start safe antipyretics/IV fluids as clinically indicated.',
  },
  {
    id: 'who-routine-anc',
    book: 'WHO Antenatal Care Guidelines (Positive Pregnancy Experience)',
    section: 'Ch. 3 — Nutrition, Micronutrients & Routine ANC Schedule',
    page: 'pp. 15–32',
    conditionTag: 'Routine Antenatal Care & Preventive Supplementation',
    keywords: [
      'routine', 'normal', 'anc', 'ifa', 'calcium', 'tt', 'td', 'missed anc', 'checkup',
    ],
    excerpt:
      'Minimum 4–8 scheduled ANC contacts, daily oral Iron (30–60 mg) + Folic Acid (400–500 mcg), Calcium supplementation from 14 weeks onward, Tetanus-Diphtheria immunization, and danger-sign counseling form the foundation for preventing maternal and perinatal morbidity.',
    clinicalAction:
      'Continue scheduled ANC checkups, reinforce IFA + Calcium adherence, and verify MCP card & birth preparedness.',
  },
];

export interface RagQueryInput {
  motherName: string;
  age: number;
  week: number;
  bp: string;
  hbLevel: number | null;
  weightKg: number | null;
  glucoseLevel: number | null;
  urineProtein?: string | null;
  dangerSigns?: string[];
  symptomNotes?: string | null;
  previousComplications?: string | null;
  existingConditions?: string | null;
  ifaAdherence?: string | null;
  doctorNotes?: string | null;
  riskResult: HybridRiskResult;
}

function retrieveTopPassages(input: RagQueryInput, topK = 3): TextbookPassage[] {
  const queryBlob = [
    input.bp,
    input.hbLevel !== null && input.hbLevel < 11 ? 'anemia hb' : '',
    input.hbLevel !== null && input.hbLevel < 7 ? 'severe anemia' : '',
    input.glucoseLevel !== null && input.glucoseLevel >= 140 ? 'glucose gdm 140' : '',
    input.urineProtein && input.urineProtein !== 'Negative' ? `proteinuria ${input.urineProtein}` : '',
    ...(input.dangerSigns || []),
    input.symptomNotes || '',
    input.previousComplications || '',
    input.existingConditions || '',
    input.ifaAdherence || '',
    input.doctorNotes || '',
    ...input.riskResult.guardrailsTriggered,
    ...input.riskResult.longitudinalAlerts,
  ]
    .join(' ')
    .toLowerCase();

  const [sys, dia] = String(input.bp || '120/80').split('/').map(Number);
  const bpBlob =
    sys >= 140 || dia >= 90
      ? ' bp hypertension 140 90'
      : sys >= 130 || dia >= 85
      ? ' bp borderline 130 85'
      : '';
  const fullText = queryBlob + bpBlob;

  const scored = OBSTETRIC_CORPUS.map((passage) => {
    let relevance = 0;
    for (const kw of passage.keywords) {
      if (fullText.includes(kw)) {
        relevance += kw.includes(' ') ? 3 : 2;
      }
    }
    return { passage, relevance };
  })
    .filter((item) => item.relevance > 0)
    .sort((a, b) => b.relevance - a.relevance);

  if (scored.length === 0) {
    return [OBSTETRIC_CORPUS.find((p) => p.id === 'who-routine-anc')!];
  }

  return scored.slice(0, topK).map((s) => s.passage);
}

/**
 * Runs Medical Textbook RAG against the curated obstetric corpus.
 * Uses Gemini (when GEMINI_API_KEY is configured) strictly grounded in retrieved passages,
 * with a deterministic textbook-grounded fallback when offline or unavailable.
 */
export async function runObstetricTextbookRag(
  input: RagQueryInput
): Promise<ObstetricRagAssessment> {
  const passages = retrieveTopPassages(input, 3);
  const citations: RagCitation[] = passages.map((p) => ({
    book: p.book,
    section: p.section,
    page: p.page,
    excerpt: p.excerpt,
  }));

  const defaultConditions = passages.map((p) => p.conditionTag);
  const defaultBullets = [
    ...input.riskResult.guardrailsTriggered.map((g) => `Safety Rule: ${g}`),
    ...input.riskResult.longitudinalAlerts.map((a) => `Trajectory: ${a}`),
    ...passages.map((p) => `${p.conditionTag}: ${p.clinicalAction}`),
  ].slice(0, 5);

  const geminiKey = process.env.GEMINI_API_KEY;
  if (geminiKey) {
    try {
      const contextText = passages
        .map(
          (p, i) =>
            `[Source ${i + 1}: ${p.book}, ${p.section}, ${p.page}]\nExcerpt: ${p.excerpt}\nRecommended Action: ${p.clinicalAction}`
        )
        .join('\n\n');

      const prompt = [
        `You are an Obstetric Clinical Decision Support RAG summarizer assisting a doctor in India.`,
        `Analyze ONLY using the patient data and the retrieved textbook excerpts below. Do not invent facts outside the retrieved passages.`,
        `Return strict JSON with keys: "suspectedConditions" (array of 1-3 short strings) and "guidelineBullets" (array of 3-5 concise clinical explanation bullets connecting the mother's symptoms/vitals/trends to the cited obstetric guidelines).`,
        ``,
        `PATIENT SUMMARY:`,
        `- Name: ${input.motherName}, Age: ${input.age}, Gestational Week: ${input.week}`,
        `- Current Vitals: BP ${input.bp}, Hb ${input.hbLevel ?? 'Not tested yet'} g/dL, Weight ${input.weightKg ?? 'N/A'} kg, Glucose ${input.glucoseLevel ?? 'Not tested yet'} mg/dL, Urine Protein ${input.urineProtein || 'Not tested'}`,
        `- Danger Signs: ${(input.dangerSigns || []).join(', ') || 'None reported'}`,
        `- ASHA Observation Notes: ${input.symptomNotes || 'None'}`,
        `- Obstetric History: ${input.previousComplications || 'None'}, Existing: ${input.existingConditions || 'None'}, IFA Adherence: ${input.ifaAdherence || 'Unknown'}`,
        `- Doctor Notes: ${input.doctorNotes || 'None'}`,
        `- Hybrid Risk Engine: ${input.riskResult.riskLevel.toUpperCase()} (${input.riskResult.riskScore}%)`,
        `- Guardrails: ${input.riskResult.guardrailsTriggered.join(' | ') || 'None'}`,
        `- Longitudinal Alerts: ${input.riskResult.longitudinalAlerts.join(' | ') || 'None'}`,
        ``,
        `RETRIEVED TEXTBOOK PASSAGES:`,
        contextText,
      ].join('\n');

      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.1-flash-lite:generateContent?key=${encodeURIComponent(
          geminiKey
        )}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ role: 'user', parts: [{ text: prompt }] }],
            generationConfig: {
              temperature: 0.2,
              maxOutputTokens: 420,
              responseMimeType: 'application/json',
            },
          }),
          signal: AbortSignal.timeout(9000),
        }
      );

      if (res.ok) {
        const data = await res.json();
        const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
        if (rawText) {
          const parsed = JSON.parse(rawText);
          if (
            Array.isArray(parsed.suspectedConditions) &&
            Array.isArray(parsed.guidelineBullets) &&
            parsed.guidelineBullets.length > 0
          ) {
            return {
              suspectedConditions: parsed.suspectedConditions.slice(0, 3),
              guidelineBullets: parsed.guidelineBullets.slice(0, 5),
              citations,
              analyzedAt: new Date().toISOString(),
              provider: 'textbook-rag:gemini-3.1-flash-lite',
            };
          }
        }
      }
    } catch (err) {
      console.warn('Textbook RAG Gemini synthesis fallback:', err);
    }
  }

  return {
    suspectedConditions: defaultConditions.slice(0, 3),
    guidelineBullets: defaultBullets,
    citations,
    analyzedAt: new Date().toISOString(),
    provider: 'textbook-rag:deterministic',
  };
}
