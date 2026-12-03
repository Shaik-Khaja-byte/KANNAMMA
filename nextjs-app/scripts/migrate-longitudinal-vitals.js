// Migration: longitudinal vitals history (pre-seeded progression vs baseline-only for new mothers) + sync doctor accounts
const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');
const bcrypt = require('bcryptjs');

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

async function columnExists(conn, db, table, column) {
  const [rows] = await conn.query(
    `SELECT COUNT(*) AS cnt FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ? AND COLUMN_NAME = ?`,
    [db, table, column]
  );
  return rows[0].cnt > 0;
}

const PRESEEDED_NAMES = new Set([
  'sujata gowda',
  'radha naik',
  'kavitha raj',
  'priya sharma',
  'savitha patel',
  'amanya reddy',
]);

function dateWeeksAgo(weeksAgo) {
  const d = new Date();
  d.setDate(d.getDate() - weeksAgo * 7);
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
  const dbName = process.env.DB_NAME || 'kannamma_db';
  const conn = await mysql.createConnection({
    host: process.env.DB_HOST || '127.0.0.1',
    port: parseInt(process.env.DB_PORT || '3306', 10),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: dbName,
  });

  try {
    // 1. Add is_preseeded column to mothers
    if (!(await columnExists(conn, dbName, 'mothers', 'is_preseeded'))) {
      await conn.query('ALTER TABLE `mothers` ADD COLUMN `is_preseeded` TINYINT(1) DEFAULT 0');
      console.log('Added mothers.is_preseeded');
    }

    // 2. Create mother_vitals_history table
    await conn.query(`
      CREATE TABLE IF NOT EXISTS mother_vitals_history (
        id INT AUTO_INCREMENT PRIMARY KEY,
        mother_id INT NOT NULL,
        recorded_date VARCHAR(20) NOT NULL,
        gestational_week INT NOT NULL,
        systolic INT NOT NULL,
        diastolic INT NOT NULL,
        hb_level DOUBLE NULL,
        weight DOUBLE NULL,
        fhr INT NULL,
        spo2 INT DEFAULT 98,
        glucose DOUBLE NULL,
        source ENUM('baseline', 'home_visit', 'consultation', 'seeded_history') DEFAULT 'baseline',
        notes TEXT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        INDEX idx_mvh_mother (mother_id, gestational_week),
        CONSTRAINT fk_mvh_mother FOREIGN KEY (mother_id) REFERENCES mothers(id) ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    // 3. Sync any active doctor users (e.g. Dr. Jhatka) into doctors table & standardize doctor@2026
    const standardDocHash = await bcrypt.hash('doctor@2026', 10);
    const [doctorUsers] = await conn.query(
      "SELECT id, username, name, phone, facility_code, status FROM users WHERE role = 'doctor' AND status = 'active'"
    );

    for (const u of doctorUsers) {
      const [existingDoc] = await conn.query(
        'SELECT id FROM doctors WHERE user_id = ? OR LOWER(name) = LOWER(?) LIMIT 1',
        [u.id, u.name]
      );
      if (existingDoc.length === 0) {
        await conn.query(
          `INSERT INTO doctors (
            user_id, name, specialization, gender, hospital_name, hospital_address,
            contact_number, availability_status, password_hash
          ) VALUES (?, ?, 'Consultant Gynecologist & Obstetrician', 'male', ?, 'Registered Clinic Hub', ?, 'available', ?)`,
          [
            u.id,
            u.name,
            u.facility_code || 'Kannamma Partner Clinic',
            u.phone || '',
            standardDocHash,
          ]
        );
        console.log(`Synced user ${u.name} into doctors table`);
      } else {
        await conn.query('UPDATE doctors SET user_id = ?, password_hash = ? WHERE id = ?', [
          u.id,
          standardDocHash,
          existingDoc[0].id,
        ]);
      }
    }

    // Ensure every doctor in doctors table uses standardized doctor@2026 hash
    await conn.query('UPDATE doctors SET password_hash = ?', [standardDocHash]);

    // 4. Populate longitudinal history for pre-seeded mock mothers vs single baseline for newly created mothers
    const [mothers] = await conn.query(
      'SELECT id, name, week, bp, hb_level, weight, glucose_level, risk_level, created_at FROM mothers'
    );

    for (const m of mothers) {
      const isMock = PRESEEDED_NAMES.has(String(m.name || '').trim().toLowerCase());
      await conn.query('UPDATE mothers SET is_preseeded = ? WHERE id = ?', [isMock ? 1 : 0, m.id]);

      const [existingPts] = await conn.query(
        'SELECT COUNT(*) AS cnt FROM mother_vitals_history WHERE mother_id = ?',
        [m.id]
      );
      if (existingPts[0].cnt > 0) continue;

      const curWeek = Math.max(4, Number(m.week) || 20);
      const { sys, dia } = parseBp(m.bp);
      const curHb = Number(m.hb_level || 11.2);
      const curWt = Number(m.weight || 58);
      const curGlu = Number(m.glucose_level || 95);

      if (isMock) {
        // Build 5 realistic chronological ANC points leading smoothly to current clinical status
        const offsets = [16, 12, 8, 4, 0];
        for (let i = 0; i < offsets.length; i++) {
          const wkOffset = offsets[i];
          const wk = Math.max(4, curWeek - wkOffset);
          const progress = i / (offsets.length - 1); // 0 -> 1
          const baseSys = m.risk_level === 'red' ? 118 : 112;
          const baseDia = m.risk_level === 'red' ? 76 : 72;
          const ptSys = Math.round(baseSys + (sys - baseSys) * progress);
          const ptDia = Math.round(baseDia + (dia - baseDia) * progress);
          const startHb = Math.min(12.2, curHb + (m.risk_level === 'green' ? 0.1 : 1.4));
          const ptHb = Number((startHb + (curHb - startHb) * progress).toFixed(1));
          const ptWt = Number((curWt - (1 - progress) * 4.5).toFixed(1));
          const ptFhr = 138 + ((m.id + i * 3) % 12);
          const ptGlu = Math.round(92 + (curGlu - 92) * progress);

          await conn.query(
            `INSERT INTO mother_vitals_history (
              mother_id, recorded_date, gestational_week, systolic, diastolic,
              hb_level, weight, fhr, spo2, glucose, source, notes
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 98, ?, 'seeded_history', ?)`,
            [
              m.id,
              dateWeeksAgo(wkOffset),
              wk,
              ptSys,
              ptDia,
              ptHb,
              ptWt,
              ptFhr,
              ptGlu,
              i === offsets.length - 1 ? 'Latest pre-referral ANC check' : `ANC Week ${wk} progression check`,
            ]
          );
        }
        console.log(`Seeded longitudinal progression for pre-seeded mother: ${m.name}`);
      } else {
        // Newly created mother: ONLY real baseline point, zero fabricated history!
        const recDate = m.created_at
          ? new Date(m.created_at).toISOString().split('T')[0]
          : new Date().toISOString().split('T')[0];
        await conn.query(
          `INSERT INTO mother_vitals_history (
            mother_id, recorded_date, gestational_week, systolic, diastolic,
            hb_level, weight, fhr, spo2, glucose, source, notes
          ) VALUES (?, ?, ?, ?, ?, ?, ?, NULL, 98, ?, 'baseline', 'Initial registration baseline')`,
          [m.id, recDate, curWeek, sys, dia, curHb, curWt, curGlu]
        );
        console.log(`Recorded single real baseline for newly registered mother: ${m.name}`);
      }
    }

    console.log('Longitudinal vitals & doctor sync completed.');
  } finally {
    await conn.end();
  }
}

main().catch((err) => {
  console.error('Migration failed:', err);
  process.exit(1);
});
