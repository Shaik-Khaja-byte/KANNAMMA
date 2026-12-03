// Idempotent script to link pre-seeded mock mothers to seeded doctors
// and populate complete demo clinical data (vitals history, visits, lab reports, prescriptions, consultations, referrals)
// Leaves newly user-created mothers (is_preseeded = 0) and their assignments completely untouched!
const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');

function loadEnv() {
  for (const file of ['.env.local', '.env']) {
    const p = path.join(__dirname, '..', file);
    if (fs.existsSync(p)) {
      const content = fs.readFileSync(p, 'utf8');
      for (const line of content.split(/\r?\n/)) {
        const trimmed = line.trim();
        if (!trimmed || trimmed.startsWith('#')) continue;
        const eq = trimmed.indexOf('=');
        if (eq === -1) continue;
        const key = trimmed.slice(0, eq).trim();
        let val = trimmed.slice(eq + 1).trim();
        if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
          val = val.slice(1, -1);
        }
        if (!(key in process.env)) {
          process.env[key] = val;
        }
      }
    }
  }
}

function dateDaysAgo(days) {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return d.toISOString().split('T')[0];
}

function parseBp(bpStr) {
  const parts = String(bpStr || '120/80').split('/');
  return {
    sys: parseInt(parts[0], 10) || 120,
    dia: parseInt(parts[1], 10) || 80,
  };
}

async function main() {
  loadEnv();
  const conn = await mysql.createConnection({
    host: process.env.DB_HOST || '127.0.0.1',
    port: parseInt(process.env.DB_PORT || '3306', 10),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'kannamma_db',
  });

  try {
    // 1. Ensure Priyanka Gowda (pre-seeded high-risk Nelamangala demo mother) exists
    const [pgRows] = await conn.query("SELECT id FROM mothers WHERE name = 'Priyanka Gowda' LIMIT 1");
    if (pgRows.length === 0) {
      await conn.query(
        `INSERT INTO mothers (
          name, age, husband_name, phone, address, village, district, latitude, longitude,
          week, gravida, parity, lmp, edd, existing_conditions, risk_level, risk_score,
          blood_group, hb_level, bp, weight, glucose_level, diabetes, emergency_contact,
          nearest_hospital, assigned_asha_name, next_anc, ifa_tablets_given, tt_doses,
          anc_visits_completed, ai_risk_explanation, compliance_rate, is_preseeded
        ) VALUES (
          'Priyanka Gowda', 28, 'Manjunath Gowda', '+91-98440-12345',
          'House No. 12, Main Road, Nelamangala', 'Nelamangala', 'Bengaluru Rural', 13.0972, 77.3911,
          32, 2, 1, ?, ?, 'Severe Gestational Hypertension', 'red', 86,
          'B+', 9.4, '156/98', 68, 108, 'No', 'Manjunath Gowda (+91-98440-12345)',
          'Nelamangala Women & Maternity Hub', 'Radha Gowda', ?, 90, 2, 3,
          'Pre-eclampsia risk: Sustained BP elevation (156/98 mmHg) with mild pedal edema and Hb 9.4 g/dL.',
          78, 1
        )`,
        [dateDaysAgo(224), dateDaysAgo(-56), dateDaysAgo(-4)]
      );
      console.log('Added pre-seeded mother Priyanka Gowda (Nelamangala)');
    } else {
      await conn.query('UPDATE mothers SET is_preseeded = 1 WHERE id = ?', [pgRows[0].id]);
    }

    // 2. Fetch active doctors by name
    const [doctors] = await conn.query('SELECT * FROM doctors');
    const docByName = new Map(doctors.map((d) => [d.name, d]));

    // Fetch ASHA worker Radha Gowda for realistic referral attribution
    const [ashaRows] = await conn.query("SELECT id, name FROM users WHERE role = 'asha' AND status = 'active' LIMIT 1");
    const ashaUserId = ashaRows[0]?.id || null;
    const ashaName = ashaRows[0]?.name || 'Radha Gowda';

    // Explicit demo assignments mapping pre-seeded mock mothers to seeded doctors
    const DEMO_MAPPING = [
      {
        motherName: 'Savitha Patel',
        doctorName: 'Dr. Sunitha Gowda',
        urgency: 'moderate',
        status: 'pending',
        distanceKm: 1.4,
        referralNotes: 'First-trimester moderate anemia (Hb 9.8 g/dL). Referred for iron supplementation review and dating scan.',
        remarks: 'Continue IFA 1x daily with Vitamin C; repeat Hb in 4 weeks.',
        report: { category: 'blood', fileName: 'ANC_Baseline_CBC_Savitha.pdf', status: 'approved', notes: 'Hb 9.8 g/dL confirmed.' },
        rx: {
          diet: 'Iron-rich green leafy vegetables, ragi, dates, citrus fruits.',
          meds: [
            { name: 'IFA 60mg + Folic Acid', dosage: '1-0-0', duration: '60 Days', instructions: 'After lunch with lemon water' },
            { name: 'Calcium + Vit D3', dosage: '0-1-0', duration: '60 Days', instructions: 'After dinner' },
          ],
        },
        sos: null,
      },
      {
        motherName: 'Priyanka Gowda',
        doctorName: 'Dr. Sunitha Gowda',
        urgency: 'critical',
        status: 'pending',
        distanceKm: 0.8,
        referralNotes: 'Urgent PIH referral: BP 156/98 mmHg at Week 32 with pedal edema and headache.',
        remarks: 'Start Labetalol 100mg BD, urine protein check ordered, monitor daily kick counts.',
        report: { category: 'blood', fileName: 'PIH_PreEclampsia_Panel_Priyanka.pdf', status: 'pending', notes: 'Elevated uric acid & urine albumin +1. Pending doctor verification.' },
        rx: {
          diet: 'Strict low-sodium diet, left lateral rest, 3L hydration daily.',
          meds: [
            { name: 'Labetalol 100mg', dosage: '1-0-1', duration: '14 Days', instructions: 'Monitor BP morning and evening' },
            { name: 'Calcium Carbonate 500mg', dosage: '1-0-1', duration: '30 Days', instructions: 'Post meals' },
          ],
        },
        sos: { reason: 'Severe Gestational Hypertension (BP 156/98 mmHg) at Week 32', status: 'dispatched' },
      },
      {
        motherName: 'Sujata Gowda',
        doctorName: 'Dr. Ananya Deshmukh',
        urgency: 'critical',
        status: 'in_review',
        distanceKm: 1.2,
        referralNotes: 'Severe pre-eclampsia indicators (BP 162/104 mmHg) + reduced fetal movement.',
        remarks: 'Immediate NST & Doppler ultrasound ordered; MgSO4 standby at Ramapura Mother & Child Hospital.',
        report: { category: 'scan', fileName: 'Doppler_USG_Week32_Sujata.pdf', status: 'pending', notes: '32W growth scan & umbilical Doppler awaiting OB-GYN sign-off.' },
        rx: {
          diet: 'Low salt high protein diet, strict bed rest.',
          meds: [
            { name: 'Labetalol 100mg', dosage: '1-1-1', duration: '14 Days', instructions: 'Continuous BP supervision' },
            { name: 'Iron + Folic Acid', dosage: '0-1-0', duration: '30 Days', instructions: 'Post lunch' },
          ],
        },
        sos: { reason: 'Extreme Hypertension (162/104 mmHg) + Reduced Fetal Movement', status: 'dispatched' },
      },
      {
        motherName: 'Priya Sharma',
        doctorName: 'Dr. Meenakshi Iyer',
        urgency: 'high',
        status: 'scheduled',
        distanceKm: 2.1,
        referralNotes: 'Trending systolic BP (134/86 mmHg) and mild anemia (Hb 10.4 g/dL) at Week 28.',
        remarks: 'Bi-weekly BP monitoring and oral iron therapy.',
        report: { category: 'blood', fileName: 'CBC_Hb_Report_Priya.pdf', status: 'approved', notes: 'Hb 10.4 g/dL.' },
        rx: {
          diet: 'Low sodium home diet, green leafy vegetables.',
          meds: [
            { name: 'Folic Acid 5mg', dosage: '1-0-0', duration: '30 Days', instructions: 'Morning' },
            { name: 'Ferrous Ascorbate', dosage: '0-0-1', duration: '30 Days', instructions: 'Night' },
          ],
        },
        sos: null,
      },
      {
        motherName: 'Kavitha Raj',
        doctorName: 'Dr. Meenakshi Iyer',
        urgency: 'high',
        status: 'pending',
        distanceKm: 1.9,
        referralNotes: 'Moderate nutritional anemia (Hb 8.4 g/dL) with 4 missed iron tablets.',
        remarks: 'Evaluate for IV Iron Sucrose infusion if Hb does not respond in 2 weeks.',
        report: { category: 'blood', fileName: 'Iron_Profile_Kavitha.pdf', status: 'pending', notes: 'Low serum ferritin. Pending doctor approval.' },
        rx: {
          diet: 'High iron diet: spinach, jaggery, pomegranate, eggs/sprouts.',
          meds: [
            { name: 'Iron Sucrose / Oral Ferrous 100mg', dosage: '1-0-1', duration: '30 Days', instructions: 'With Vitamin C' },
          ],
        },
        sos: null,
      },
      {
        motherName: 'Amanya Reddy',
        doctorName: 'Dr. Priya Kulkarni',
        urgency: 'routine',
        status: 'completed',
        distanceKm: 1.6,
        referralNotes: 'Routine Week 16 second-trimester ANC checkup. All vitals normal.',
        remarks: 'Normal progression. Anomaly scan scheduled at Week 20.',
        report: { category: 'scan', fileName: 'NT_Scan_Week13_Amanya.pdf', status: 'approved', notes: 'Normal nuchal translucency.' },
        rx: {
          diet: 'Balanced pregnancy nutrition, 2.5L fluids.',
          meds: [
            { name: 'Calcium + D3', dosage: '0-1-0', duration: '60 Days', instructions: 'After lunch' },
            { name: 'IFA 60mg', dosage: '0-0-1', duration: '60 Days', instructions: 'After dinner' },
          ],
        },
        sos: null,
      },
      {
        motherName: 'Radha Naik',
        doctorName: 'Dr. Priya Kulkarni',
        urgency: 'critical',
        status: 'pending',
        distanceKm: 2.3,
        referralNotes: 'Uncontrolled Gestational Diabetes (fasting glucose 142 mg/dL) with missed Metformin doses.',
        remarks: 'Medical nutrition therapy + 7-point blood sugar profile required.',
        report: { category: 'blood', fileName: 'OGTT_Glucose_Profile_Radha.pdf', status: 'pending', notes: 'Fasting 142 mg/dL, PPBS 188 mg/dL. Pending review.' },
        rx: {
          diet: 'GDM diabetic diet: small frequent meals, avoid simple sugars.',
          meds: [
            { name: 'Metformin 500mg', dosage: '1-0-1', duration: '30 Days', instructions: 'With breakfast and dinner' },
          ],
        },
        sos: { reason: 'Uncontrolled GDM with metabolic instability (Glucose 142+ mg/dL)', status: 'initiated' },
      },
    ];

    for (const item of DEMO_MAPPING) {
      const [mRows] = await conn.query('SELECT * FROM mothers WHERE name = ? AND is_preseeded = 1 LIMIT 1', [
        item.motherName,
      ]);
      const doctor = docByName.get(item.doctorName);
      if (!mRows.length || !doctor) continue;

      const mother = mRows[0];
      const motherId = mother.id;

      // Link doctor_assignments idempotently
      const [existingAssign] = await conn.query('SELECT id FROM doctor_assignments WHERE mother_id = ?', [motherId]);
      if (existingAssign.length === 0) {
        await conn.query(
          `INSERT INTO doctor_assignments (
            mother_id, doctor_id, asha_user_id, asha_name, hospital_name, distance_km,
            urgency, referral_notes, consultation_status, doctor_remarks
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            motherId,
            doctor.id,
            ashaUserId,
            ashaName,
            doctor.hospital_name,
            item.distanceKm,
            item.urgency,
            item.referralNotes,
            item.status,
            item.remarks,
          ]
        );
      }

      // Sync mothers table
      await conn.query(
        `UPDATE mothers
         SET assigned_doctor_id = ?, assigned_doctor = ?, nearest_hospital = ?, doctor_notes = ?, is_preseeded = 1
         WHERE id = ?`,
        [doctor.id, doctor.name, doctor.hospital_name, item.remarks, motherId]
      );

      // Ensure 5-point longitudinal vitals history exists for pre-seeded mothers
      const [vhCount] = await conn.query('SELECT COUNT(*) AS cnt FROM mother_vitals_history WHERE mother_id = ?', [motherId]);
      if (vhCount[0].cnt === 0) {
        const curWeek = Math.max(4, Number(mother.week) || 20);
        const { sys, dia } = parseBp(mother.bp);
        const curHb = Number(mother.hb_level || 11.0);
        const curWt = Number(mother.weight || 60);
        const curGlu = Number(mother.glucose_level || 95);
        const offsets = [16, 12, 8, 4, 0];
        for (let i = 0; i < offsets.length; i++) {
          const wk = Math.max(4, curWeek - offsets[i]);
          const prog = i / (offsets.length - 1);
          const baseSys = mother.risk_level === 'red' ? 120 : 112;
          const baseDia = mother.risk_level === 'red' ? 76 : 72;
          await conn.query(
            `INSERT INTO mother_vitals_history (
              mother_id, recorded_date, gestational_week, systolic, diastolic,
              hb_level, weight, fhr, spo2, glucose, source, notes
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 98, ?, 'seeded_history', ?)`,
            [
              motherId,
              dateDaysAgo(offsets[i] * 7),
              wk,
              Math.round(baseSys + (sys - baseSys) * prog),
              Math.round(baseDia + (dia - baseDia) * prog),
              Number((Math.min(12.2, curHb + 1.1) + (curHb - Math.min(12.2, curHb + 1.1)) * prog).toFixed(1)),
              Number((curWt - (1 - prog) * 4.5).toFixed(1)),
              140 + ((motherId + i * 2) % 10),
              Math.round(90 + (curGlu - 90) * prog),
              `ANC Week ${wk} progression check`,
            ]
          );
        }
      }

      // Ensure home_visits history exists
      const [hvCount] = await conn.query('SELECT COUNT(*) AS cnt FROM home_visits WHERE mother_id = ?', [motherId]);
      if (hvCount[0].cnt === 0) {
        await conn.query(
          `INSERT INTO home_visits (mother_id, asha_user_id, visit_date, visit_time, visit_type, status, bp_logged, weight_logged, hb_logged, ifa_given, tt_given, notes)
           VALUES (?, ?, ?, '10:30', 'ANC', 'completed', ?, ?, ?, 30, 1, ?)`,
          [motherId, ashaUserId, dateDaysAgo(14), mother.bp || '120/80', mother.weight || 58, mother.hb_level || 11.0, item.referralNotes]
        );
        await conn.query(
          `INSERT INTO home_visits (mother_id, asha_user_id, visit_date, visit_time, visit_type, status, notes)
           VALUES (?, ?, ?, '11:00', 'ANC', 'scheduled', 'Post-referral doctor follow-up check')`,
          [motherId, ashaUserId, dateDaysAgo(-3)]
        );
      }

      // Ensure lab report exists
      const [repCount] = await conn.query('SELECT COUNT(*) AS cnt FROM reports WHERE mother_id = ?', [motherId]);
      if (repCount[0].cnt === 0) {
        await conn.query(
          `INSERT INTO reports (mother_id, mother_name, category, file_name, file_size, date, verified, verified_by, notes, status)
           VALUES (?, ?, ?, ?, '1.1 MB', ?, ?, ?, ?, ?)`,
          [
            motherId,
            mother.name,
            item.report.category,
            item.report.fileName,
            dateDaysAgo(2),
            item.report.status === 'approved' ? 1 : 0,
            item.report.status === 'approved' ? doctor.name : null,
            item.report.notes,
            item.report.status,
          ]
        );
      }

      // Ensure digital prescription exists
      const [rxCount] = await conn.query('SELECT COUNT(*) AS cnt FROM prescriptions WHERE patient_id = ?', [motherId]);
      if (rxCount[0].cnt === 0) {
        const [rxRes] = await conn.query(
          `INSERT INTO prescriptions (patient_id, patient_name, date, diet_notes, doctor_signature)
           VALUES (?, ?, ?, ?, ?)`,
          [motherId, mother.name, dateDaysAgo(3), item.rx.diet, doctor.name]
        );
        for (const med of item.rx.meds) {
          await conn.query(
            `INSERT INTO prescription_medicines (prescription_id, name, dosage, duration, instructions)
             VALUES (?, ?, ?, ?, ?)`,
            [rxRes.insertId, med.name, med.dosage, med.duration, med.instructions]
          );
        }
      }

      // Ensure consultation log exists
      const [consCount] = await conn.query('SELECT COUNT(*) AS cnt FROM consultations WHERE patient_id = ?', [motherId]);
      if (consCount[0].cnt === 0) {
        await conn.query(
          `INSERT INTO consultations (patient_id, patient_name, date, notes, language, voice_dictated, recommendations, follow_up_weeks)
           VALUES (?, ?, ?, ?, 'en', 0, ?, ?)`,
          [
            motherId,
            mother.name,
            dateDaysAgo(1),
            item.referralNotes,
            item.remarks,
            item.urgency === 'critical' ? 1 : 2,
          ]
        );
      }

      // Ensure active SOS referral exists for critical cases
      if (item.sos) {
        const [refCount] = await conn.query('SELECT COUNT(*) AS cnt FROM referrals WHERE mother_id = ?', [motherId]);
        if (refCount[0].cnt === 0) {
          const [refRes] = await conn.query(
            `INSERT INTO referrals (mother_id, mother_name, reason, source_phc, target_hospital, doctor_in_charge, escort_asha, status, severity, eta_minutes)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'critical', 15)`,
            [
              motherId,
              mother.name,
              item.sos.reason,
              `${mother.village || 'Field'} Sub-Center`,
              doctor.hospital_name,
              doctor.name,
              ashaName,
              item.sos.status,
            ]
          );
          await conn.query('INSERT INTO referral_logs (referral_id, time, text) VALUES (?, ?, ?)', [
            refRes.insertId,
            '09:30',
            `Referral escalated by ${ashaName} to ${doctor.name} (${doctor.hospital_name}).`,
          ]);
        }
      }
    }

    // Also ensure an initial ASHA liaison message exists for Radha Gowda under Doctor module
    const [msgCount] = await conn.query("SELECT COUNT(*) AS cnt FROM messages WHERE module = 'doctor' AND recipient_name = ?", [ashaName]);
    if (msgCount[0].cnt === 0) {
      await conn.query(
        `INSERT INTO messages (sender_type, sender_id, recipient_id, recipient_name, recipient_type, content, \`read\`, module)
         VALUES ('asha', 'asha4', 'doc', ?, 'asha', 'Referred high-risk Nelamangala & Ramapura cases with updated BP and Hb logs for review.', 0, 'doctor')`,
        [ashaName]
      );
    }

    console.log('Seeded and linked all pre-seeded mock mothers & full clinical demo records to seeded doctors.');
  } finally {
    await conn.end();
  }
}

main().catch((err) => {
  console.error('Demo seed failed:', err);
  process.exit(1);
});
