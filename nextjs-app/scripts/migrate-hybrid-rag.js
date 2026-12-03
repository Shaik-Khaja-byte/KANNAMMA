// Idempotent MySQL migration for Hybrid Longitudinal Risk Engine & Medical Textbook RAG columns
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

async function addColumnIfMissing(conn, db, table, column, definition) {
  const [rows] = await conn.query(
    `SELECT COUNT(*) AS cnt FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ? AND COLUMN_NAME = ?`,
    [db, table, column]
  );
  if (rows[0].cnt === 0) {
    await conn.query(`ALTER TABLE \`${table}\` ADD COLUMN \`${column}\` ${definition}`);
    console.log(`Added ${table}.${column}`);
  }
}

async function main() {
  loadEnv();
  const dbName = process.env.DB_NAME || 'kannamma_db';
  const conn = await mysql.createConnection({
    host: process.env.DB_HOST || '127.0.0.1',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: dbName,
  });

  try {
    await addColumnIfMissing(conn, dbName, 'mothers', 'danger_signs', 'TEXT NULL');
    await addColumnIfMissing(conn, dbName, 'mothers', 'symptom_notes', 'TEXT NULL');
    await addColumnIfMissing(conn, dbName, 'mothers', 'previous_complications', "VARCHAR(255) NULL DEFAULT 'None'");
    await addColumnIfMissing(conn, dbName, 'mothers', 'ifa_adherence', "VARCHAR(50) NULL DEFAULT 'Taking regularly'");
    await addColumnIfMissing(conn, dbName, 'mothers', 'labs_pending', 'TINYINT(1) DEFAULT 0');
    await addColumnIfMissing(conn, dbName, 'mothers', 'risk_breakdown_json', 'LONGTEXT NULL');
    await addColumnIfMissing(conn, dbName, 'mothers', 'rag_assessment_json', 'LONGTEXT NULL');

    await addColumnIfMissing(conn, dbName, 'anc_checkups', 'danger_signs', 'TEXT NULL');
    await addColumnIfMissing(conn, dbName, 'anc_checkups', 'symptom_notes', 'TEXT NULL');

    // Backfill realistic symptom notes & RAG context only for pre-seeded demo mothers if empty
    const [preseeded] = await conn.query(
      'SELECT id, name, bp, hb_level, glucose_level, existing_conditions, danger_signs, rag_assessment_json FROM mothers WHERE is_preseeded = 1'
    );

    for (const m of preseeded) {
      if (!m.rag_assessment_json) {
        const [sys, dia] = String(m.bp || '120/80').split('/').map(Number);
        const hb = Number(m.hb_level || 11);
        const glu = Number(m.glucose_level || 95);
        const signs = [];
        let notes = 'Pre-seeded clinical baseline.';
        if (sys >= 140 || dia >= 90) {
          signs.push('Severe headache', 'Swelling in hands/face/feet (Edema)');
          notes = 'ASHA noted frontal headache and mild pedal/facial puffiness during home visit.';
        } else if (hb < 10) {
          signs.push('Severe dizziness / extreme fatigue / breathlessness');
          notes = 'Mother reports tiredness climbing stairs and irregular IFA intake earlier.';
        } else if (glu >= 140) {
          notes = 'Fasting sugar elevated; diet counseling and repeat OGTT advised.';
        }
        await conn.query(
          `UPDATE mothers SET danger_signs = COALESCE(danger_signs, ?), symptom_notes = COALESCE(symptom_notes, ?) WHERE id = ?`,
          [JSON.stringify(signs), notes, m.id]
        );
      }
    }

    console.log('Hybrid Risk & Textbook RAG migration completed.');
  } finally {
    await conn.end();
  }
}

main().catch((err) => {
  console.error('Migration failed:', err);
  process.exit(1);
});
