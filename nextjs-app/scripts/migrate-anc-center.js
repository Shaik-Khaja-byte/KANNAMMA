// Idempotent MySQL migration for structured ANC Center checkups & clinical screenings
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

async function columnExists(conn, db, table, column) {
  const [rows] = await conn.query(
    `SELECT COUNT(*) AS cnt FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ? AND COLUMN_NAME = ?`,
    [db, table, column]
  );
  return rows[0].cnt > 0;
}

async function addColumnIfMissing(conn, db, table, column, definition) {
  if (!(await columnExists(conn, db, table, column))) {
    await conn.query(`ALTER TABLE \`${table}\` ADD COLUMN \`${column}\` ${definition}`);
    console.log(`Added ${table}.${column}`);
  }
}

function dateDaysAgo(days) {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return d.toISOString().split('T')[0];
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
    // 1. Extend mothers table with baseline ANC card & screening summary columns
    await addColumnIfMissing(conn, dbName, 'mothers', 'mcp_card_number', 'VARCHAR(60) NULL');
    await addColumnIfMissing(conn, dbName, 'mothers', 'height_cm', 'DOUBLE NULL');
    await addColumnIfMissing(conn, dbName, 'mothers', 'hiv_status', "VARCHAR(30) DEFAULT 'Pending'");
    await addColumnIfMissing(conn, dbName, 'mothers', 'vdrl_status', "VARCHAR(30) DEFAULT 'Pending'");
    await addColumnIfMissing(conn, dbName, 'mothers', 'hbsag_status', "VARCHAR(30) DEFAULT 'Pending'");

    // 2. Create structured anc_checkups table
    await conn.query(`
      CREATE TABLE IF NOT EXISTS anc_checkups (
        id INT AUTO_INCREMENT PRIMARY KEY,
        mother_id INT NOT NULL,
        visit_number INT NOT NULL DEFAULT 1,
        visit_stage ENUM('ANC-1 (<=12 wks)', 'ANC-2 (14-26 wks)', 'ANC-3 (28-34 wks)', 'ANC-4 (36-40 wks)', 'Follow-up / PMSMA') NOT NULL DEFAULT 'ANC-1 (<=12 wks)',
        checkup_date VARCHAR(20) NOT NULL,
        gestational_week INT NOT NULL,
        mcp_card_issued TINYINT(1) DEFAULT 1,
        weight_kg DOUBLE NULL,
        height_cm DOUBLE NULL,
        bmi DOUBLE NULL,
        bp_systolic INT NOT NULL DEFAULT 120,
        bp_diastolic INT NOT NULL DEFAULT 80,
        pallor ENUM('None', 'Mild', 'Moderate', 'Severe') DEFAULT 'None',
        pedal_edema TINYINT(1) DEFAULT 0,
        fundal_height_cm DOUBLE NULL,
        fetal_heart_rate INT NULL,
        fetal_movements ENUM('Not Felt Yet', 'Active', 'Reduced', 'Absent') DEFAULT 'Active',
        hb_level DOUBLE NULL,
        urine_protein ENUM('Negative', 'Trace', '+1', '+2', '+3') DEFAULT 'Negative',
        urine_sugar ENUM('Negative', 'Trace', '+1', '+2') DEFAULT 'Negative',
        blood_glucose DOUBLE NULL,
        blood_group_rh VARCHAR(15) NULL,
        hiv_status ENUM('Non-Reactive', 'Reactive', 'Pending') DEFAULT 'Pending',
        vdrl_status ENUM('Non-Reactive', 'Reactive', 'Pending') DEFAULT 'Pending',
        hbsag_status ENUM('Negative', 'Positive', 'Pending') DEFAULT 'Pending',
        td_dose_given ENUM('None', 'TT-1', 'TT-2', 'Booster') DEFAULT 'None',
        ifa_tablets_given INT DEFAULT 0,
        calcium_tablets_given INT DEFAULT 0,
        danger_signs_counseled TINYINT(1) DEFAULT 1,
        birth_plan_ready TINYINT(1) DEFAULT 0,
        high_risk_detected TINYINT(1) DEFAULT 0,
        high_risk_reasons TEXT NULL,
        recorded_by VARCHAR(255) DEFAULT 'ANC Clinic',
        notes TEXT NULL,
        next_anc_date VARCHAR(20) NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        INDEX idx_ac_mother (mother_id),
        INDEX idx_ac_date (checkup_date),
        CONSTRAINT fk_ac_mother FOREIGN KEY (mother_id) REFERENCES mothers(id) ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    // 3. Seed realistic ANC checkups ONLY for pre-seeded mock mothers (is_preseeded = 1)
    // Newly registered mothers (is_preseeded = 0) start clean with 0 fabricated checkups!
    const [preseededMothers] = await conn.query(
      'SELECT * FROM mothers WHERE is_preseeded = 1 ORDER BY id ASC'
    );

    const stages = [
      'ANC-1 (<=12 wks)',
      'ANC-2 (14-26 wks)',
      'ANC-3 (28-34 wks)',
      'ANC-4 (36-40 wks)',
    ];

    for (const m of preseededMothers) {
      const [existing] = await conn.query(
        'SELECT COUNT(*) AS cnt FROM anc_checkups WHERE mother_id = ?',
        [m.id]
      );
      if (existing[0].cnt > 0) continue;

      const curWeek = Math.max(8, Number(m.week) || 20);
      const completedTarget = curWeek >= 30 ? 3 : curWeek >= 18 ? 2 : 1;
      const [sysStr, diaStr] = String(m.bp || '120/80').split('/');
      const curSys = parseInt(sysStr, 10) || 120;
      const curDia = parseInt(diaStr, 10) || 80;
      const curHb = Number(m.hb_level || 11.0);
      const curWt = Number(m.weight || 58);
      const curGlu = Number(m.glucose_level || 95);

      for (let v = 1; v <= completedTarget; v++) {
        const isLast = v === completedTarget;
        const wk = v === 1 ? Math.min(12, curWeek) : v === 2 ? Math.min(24, curWeek) : curWeek;
        const daysBack = (completedTarget - v) * 42 + 4;
        const visitSys = isLast ? curSys : Math.max(110, curSys - (completedTarget - v) * 10);
        const visitDia = isLast ? curDia : Math.max(70, curDia - (completedTarget - v) * 6);
        const visitHb = isLast ? curHb : Number(Math.min(12.2, curHb + (completedTarget - v) * 0.6).toFixed(1));
        const visitWt = Number((curWt - (completedTarget - v) * 2.2).toFixed(1));
        const heightCm = 156;
        const bmi = Number((visitWt / ((heightCm / 100) * (heightCm / 100))).toFixed(1));
        const highRisk = visitSys >= 140 || visitDia >= 90 || visitHb < 10.0 || curGlu >= 140;

        await conn.query(
          `INSERT INTO anc_checkups (
            mother_id, visit_number, visit_stage, checkup_date, gestational_week, mcp_card_issued,
            weight_kg, height_cm, bmi, bp_systolic, bp_diastolic, pallor, pedal_edema,
            fundal_height_cm, fetal_heart_rate, fetal_movements, hb_level, urine_protein, urine_sugar,
            blood_glucose, blood_group_rh, hiv_status, vdrl_status, hbsag_status,
            td_dose_given, ifa_tablets_given, calcium_tablets_given, danger_signs_counseled,
            birth_plan_ready, high_risk_detected, high_risk_reasons, recorded_by, notes, next_anc_date
          ) VALUES (?, ?, ?, ?, ?, 1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Non-Reactive', 'Non-Reactive', 'Negative', ?, 30, 30, 1, ?, ?, ?, 'ANC Clinic Coordinator', ?, ?)`,
          [
            m.id,
            v,
            stages[v - 1],
            dateDaysAgo(daysBack),
            wk,
            visitWt,
            heightCm,
            bmi,
            visitSys,
            visitDia,
            visitHb < 9.5 ? 'Moderate' : visitHb < 11.0 ? 'Mild' : 'None',
            isLast && visitSys >= 145 ? 1 : 0,
            wk >= 16 ? Number((wk - 1).toFixed(1)) : null,
            wk >= 14 ? 142 : null,
            wk >= 18 ? (m.name === 'Sujata Gowda' && isLast ? 'Reduced' : 'Active') : 'Not Felt Yet',
            visitHb,
            isLast && visitSys >= 150 ? '+1' : 'Negative',
            isLast && curGlu >= 140 ? '+1' : 'Negative',
            isLast ? curGlu : 92,
            m.blood_group || 'O+',
            v === 1 ? 'TT-1' : v === 2 ? 'TT-2' : 'None',
            v >= 3 ? 1 : 0,
            highRisk ? 1 : 0,
            highRisk ? (m.ai_risk_explanation || 'Clinical risk threshold flagged during ANC exam') : '',
            isLast ? (m.ai_risk_explanation || `ANC Visit ${v} completed smoothly.`) : `ANC Visit ${v} baseline screening completed.`,
            isLast ? (m.next_anc && /^\d{4}-\d{2}-\d{2}$/.test(m.next_anc) ? m.next_anc : dateDaysAgo(-14)) : null,
          ]
        );
      }

      // Sync mother's summary ANC counters & screening statuses
      const nextDate =
        m.next_anc && /^\d{4}-\d{2}-\d{2}$/.test(m.next_anc) ? m.next_anc : dateDaysAgo(-10);
      await conn.query(
        `UPDATE mothers
         SET anc_visits_completed = ?,
             tt_doses = GREATEST(COALESCE(tt_doses, 0), ?),
             ifa_tablets_given = GREATEST(COALESCE(ifa_tablets_given, 0), ?),
             mcp_card_number = COALESCE(mcp_card_number, CONCAT('MCP-', LPAD(id, 5, '0'))),
             height_cm = COALESCE(height_cm, 156),
             hiv_status = 'Non-Reactive',
             vdrl_status = 'Non-Reactive',
             hbsag_status = 'Negative',
             next_anc = ?
         WHERE id = ?`,
        [completedTarget, Math.min(2, completedTarget), completedTarget * 30, nextDate, m.id]
      );
      console.log(`Seeded ${completedTarget} structured ANC checkups for ${m.name}`);
    }

    console.log('ANC Center migration completed.');
  } finally {
    await conn.end();
  }
}

main().catch((err) => {
  console.error('ANC migration failed:', err);
  process.exit(1);
});
