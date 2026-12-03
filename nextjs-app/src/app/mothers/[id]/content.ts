export interface DoctorArticle {
  id: string;
  trimester: '1st Trimester' | '2nd Trimester' | '3rd Trimester' | 'All Trimesters';
  readTime: string;
  author: string;
  authorRole: string;
  title: string;
  summary: string;
  takeaways: string[];
  sections: { heading: string; body: string }[];
}

export interface ExternalResource {
  id: string;
  source: string;
  title: string;
  summary: string;
  url: string;
}

export function getQuotesForTrimester(week: number): string[] {
  if (week <= 13) {
    return [
      'Even on days when you feel exhausted, your body is quietly building an entire world from love and strength.',
      'Be gentle with yourself right now—resting is not falling behind, it is nurturing two hearts at once.',
      'Small sips of water, quiet moments, and one steady breath at a time are more than enough today.',
    ];
  }
  if (week <= 27) {
    return [
      'With every gentle kick and quiet heartbeat, remember how deeply capable and strong you already are.',
      'You are carrying life with quiet grace—celebrate every nourishing meal and every peaceful walk you take.',
      'Your warmth is your baby’s very first home. Keep honoring your body’s need for comfort and rest.',
    ];
  }
  return [
    'You are closer every day to holding the tiny miracle who already knows the rhythm of your heartbeat.',
    'Every breath, every stretch, and every checkup brings you closer to meeting your little one safely.',
    'Trust your strength—you have carried life this far, and your care team is walking right beside you to the finish line.',
  ];
}

export function getStageMilestone(week: number): {
  trimester: number;
  trimesterLabel: string;
  babyFocus: string;
  motherFocus: string;
} {
  if (week <= 13) {
    return {
      trimester: 1,
      trimesterLabel: 'First Trimester (Weeks 1–13)',
      babyFocus: 'Major organs, neural pathways, and tiny heartbeat foundations are forming rapidly.',
      motherFocus: 'Folic acid, small frequent hydration/meals, nausea relief, and ANC-1 baseline lab registration.',
    };
  }
  if (week <= 27) {
    return {
      trimester: 2,
      trimesterLabel: 'Second Trimester (Weeks 14–27)',
      babyFocus: 'Your baby’s hearing develops, bones strengthen, and gentle movements/kicks begin.',
      motherFocus: 'Daily Iron & Folic Acid + Calcium, anatomy ultrasound, BP & Hemoglobin monitoring, and steady nutrition.',
    };
  }
  return {
    trimester: 3,
    trimesterLabel: 'Third Trimester (Weeks 28–40)',
    babyFocus: 'Rapid healthy weight gain, lung maturation, and settling head-down for a safe birth.',
    motherFocus: 'Daily kick awareness, left-side rest posture, BP/sugar checks, birth preparedness, and hospital bag readiness.',
  };
}

export const DANGER_SIGNS = [
  'Severe or persistent headache with blurred vision or seeing spots',
  'Sudden swelling of face, hands, or severe swelling in feet/ankles',
  'Any vaginal bleeding, spotting, or sudden gush of watery fluid',
  'Noticeably reduced or absent baby movements (especially after Week 24)',
  'High fever, severe upper-abdominal pain, chest pain, or shortness of breath',
];

export const DOCTOR_ARTICLES: DoctorArticle[] = [
  {
    id: 'anemia-ifa-nutrition',
    trimester: 'All Trimesters',
    readTime: '4 min read',
    author: 'Dr. Sunitha Gowda',
    authorRole: 'Senior Consultant Obstetrician & Gynecologist',
    title: 'Preventing Maternal Anemia: How to Get the Best From Your Daily Iron & Folic Acid',
    summary:
      'Low hemoglobin causes tiredness and can stress both mother and baby. Simple timing tricks dramatically improve how well your body absorbs iron.',
    takeaways: [
      'Take your IFA tablet with vitamin-C rich citrus, lemon water, or amla to boost absorption.',
      'Avoid tea, coffee, or milk within 1 hour of your iron tablet—tannins and calcium block iron uptake.',
      'Take calcium tablets at a different meal (e.g., morning vs evening) rather than at the exact same time as iron.',
    ],
    sections: [
      {
        heading: 'Why Hemoglobin Matters Every Trimester',
        body: 'During pregnancy, your blood volume expands by nearly 40–50% to nourish the placenta and growing baby. Hemoglobin carries oxygen through every tissue; when levels dip below 11 g/dL, fatigue, dizziness, and breathlessness set in quickly.',
      },
      {
        heading: 'Gentle Ways to Prevent Stomach Discomfort',
        body: 'If your Iron & Folic Acid tablet upsets your stomach, take it 30 minutes after a balanced lunch or dinner rather than on an empty stomach. Drink plenty of water and include fiber-rich vegetables, dals, spinach, dates, roasted chana, and vitamin C fruits.',
      },
      {
        heading: 'When to Request an Extra Hemoglobin Check',
        body: 'Always attend your scheduled ANC lab visits so your doctor can adjust your IFA dosage if needed (prophylactic vs therapeutic dose) and catch anemia early before delivery.',
      },
    ],
  },
  {
    id: 'early-nausea-fatigue',
    trimester: '1st Trimester',
    readTime: '3 min read',
    author: 'Dr. Meenakshi Iyer',
    authorRole: 'Maternal & Fetal Medicine Specialist',
    title: 'Surviving Morning Sickness & Deep Fatigue Without Guilt',
    summary:
      'Practical, gentle strategies to keep nourished and hydrated when food smells feel overwhelming during early pregnancy.',
    takeaways: [
      'Eat 5–6 small, dry snacks (roasted makhana, toast, idli, bananas) before getting out of bed.',
      'Sip lukewarm lemon water, buttermilk, or ORS steadily instead of chugging cold water all at once.',
      'Seek care promptly if you cannot keep liquids down for 24 hours.',
    ],
    sections: [
      {
        heading: 'Why Fatigue Feels So Heavy Early On',
        body: 'Rising progesterone and rapid placenta formation take enormous energy in the first 12 weeks. Feeling sleepy in the afternoon is a normal physiological sign that your body is prioritizing growth.',
      },
      {
        heading: 'Soothing Nausea Triggered by Smells',
        body: 'Room-temperature or mildly cool foods release fewer strong aromas than steaming hot meals. Ginger tea, dry crackers, curd rice, and small protein bites help steady blood sugar so nausea spikes less often.',
      },
    ],
  },
  {
    id: 'movement-sleep-posture',
    trimester: '2nd Trimester',
    readTime: '4 min read',
    author: 'Dr. Ananya Deshmukh',
    authorRole: 'Obstetrician & Perinatal Wellness Advisor',
    title: 'Safe Walking, Pelvic Comfort & Left-Side Sleeping Guide',
    summary:
      'Why a gentle 20–30 minute daily walk and sleeping on your left side boost circulation to your baby and ease lower-back tension.',
    takeaways: [
      'Walk at a conversational pace where you can still speak comfortably without gasping.',
      'Sleep on your left side with a soft pillow tucked between your knees from the 2nd trimester onward.',
      'Stop and rest immediately if you feel dizziness, cramping, or shortness of breath.',
    ],
    sections: [
      {
        heading: 'The Science Behind Left-Side Rest',
        body: 'As your uterus grows in the second and third trimesters, lying flat on your back can compress the major vein returning blood to your heart. Resting on your left side keeps blood flow wide open to both your kidneys and the placenta.',
      },
      {
        heading: 'How Gentle Walking Helps Delivery Readiness',
        body: 'Unless your doctor has advised strict pelvic rest (for conditions like placenta previa or severe hypertension), 20–30 minutes of gentle walking improves insulin sensitivity, eases ankle swelling, and boosts restorative sleep.',
      },
    ],
  },
  {
    id: 'bp-swelling-preeclampsia',
    trimester: '3rd Trimester',
    readTime: '4 min read',
    author: 'Dr. Nandini Menon',
    authorRole: 'High-Risk Pregnancy Specialist',
    title: 'Blood Pressure, Swelling & Knowing When to Call Your ASHA or Doctor',
    summary:
      'Mild evening foot puffiness is common in late pregnancy—here is how doctors tell harmless swelling apart from warning signs of pre-eclampsia.',
    takeaways: [
      'Never miss a BP or urine protein checkup in your 3rd trimester.',
      'Sudden puffiness around your eyes/fingers paired with headache or blurry vision needs same-day evaluation.',
      'Notice your baby’s daily kick pattern after meals.',
    ],
    sections: [
      {
        heading: 'Normal Puffiness vs Warning Edema',
        body: 'Mild ankle swelling at the end of a warm day that goes down overnight with leg elevation is normal. Rapid swelling in the face or hands, sudden weight jump, or severe pain just below your ribs warrants immediate checkup.',
      },
      {
        heading: 'Counting Baby Movements Calmly',
        body: 'In the third trimester, take 30 quiet minutes after lunch or dinner resting on your left side. Babies sleep in cycles, so healthy movement patterns feel reassuringly consistent day to day. If movements drop noticeably, contact your ASHA worker right away.',
      },
    ],
  },
  {
    id: 'emotional-wellbeing-birth-plan',
    trimester: '3rd Trimester',
    readTime: '5 min read',
    author: 'Dr. Deepika Shetty',
    authorRole: 'Obstetrician & Maternal Mental Health Advocate',
    title: 'Caring for Your Mind & Preparing Calmly for Safe Delivery',
    summary:
      'Feeling waves of excitement and sudden fear before delivery is deeply human. Simple grounding habits and early hospital planning restore calm.',
    takeaways: [
      'Pack your MCP/ANC card, blood group report, clothes for you & baby, and emergency contacts by Week 34.',
      'Confirm emergency transport (108 / family vehicle) and your ASHA worker’s phone number in advance.',
      'Share anxious thoughts openly with a trusted companion, doctor, or right here in your journal.',
    ],
    sections: [
      {
        heading: 'Emotional Shifts Are Normal—Not Weakness',
        body: 'Hormonal changes, sleep disruption, and responsibility for a new life can stir anxiety or tearfulness. Talking through worries aloud reduces stress hormones and helps your support network show up for you.',
      },
      {
        heading: 'Your Birth Readiness Checklist',
        body: 'Keep your latest lab reports, prescriptions, and MCP card together in one waterproof pouch. Know which maternity facility your doctor recommends and let a family member accompany you to your final ANC visits.',
      },
    ],
  },
];

export const TRUSTED_EXTERNAL_RESOURCES: ExternalResource[] = [
  {
    id: 'who-anc',
    source: 'World Health Organization (WHO)',
    title: 'WHO Recommendations on Antenatal Care for a Positive Pregnancy Experience',
    summary: 'Global evidence-based standards on nutrition, iron/folic acid supplementation, checkup schedules, and maternal wellness.',
    url: 'https://www.who.int/publications/i/item/9789241549912',
  },
  {
    id: 'nhm-mcp',
    source: 'MoHFW / National Health Mission (India)',
    title: 'Maternal Health & PMSMA Antenatal Care Guidelines',
    summary: 'Official Indian Ministry of Health maternal care guidance, 4-visit ANC checkup standards, MCP tracking, and safe institutional delivery.',
    url: 'https://pmsma.mohfw.gov.in/',
  },
  {
    id: 'acog-wellness',
    source: 'ACOG Patient Education',
    title: 'Exercise, Nutrition & Emotional Health During Pregnancy',
    summary: 'Clinician-reviewed patient guidance on safe physical activity, balanced trimester nutrition, and managing perinatal anxiety.',
    url: 'https://www.acog.org/womens-health/pregnancy',
  },
  {
    id: 'mayo-trimesters',
    source: 'Mayo Clinic Health Library',
    title: 'Pregnancy Week-by-Week: Fetal Development & Maternal Changes',
    summary: 'Clear trimester-by-trimester overview of baby growth milestones, common symptoms, and warning signs to discuss with your doctor.',
    url: 'https://www.mayoclinic.org/healthy-lifestyle/pregnancy-week-by-week/basics/pregnancy-week-by-week/hlv-20049471',
  },
];
