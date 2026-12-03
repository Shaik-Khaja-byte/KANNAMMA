// Idempotent MySQL migration for Kannamma ASHA Command Center (real DB-backed workflows)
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
    // 1. Users table extensions for ASHA worker profile
    await addColumnIfMissing(conn, dbName, 'users', 'region', 'VARCHAR(100) NULL');
    await addColumnIfMissing(conn, dbName, 'users', 'sector', 'VARCHAR(100) NULL');
    await addColumnIfMissing(conn, dbName, 'users', 'assigned_village', 'VARCHAR(100) NULL');

    // Ensure existing ASHA users have non-null worker metadata
    await conn.query(`
      UPDATE users
      SET
        worker_id = COALESCE(NULLIF(worker_id, ''), CONCAT('ASHA-', LPAD(id, 4, '0'))),
        region = COALESCE(NULLIF(region, ''), 'Bengaluru Rural'),
        sector = COALESCE(NULLIF(sector, ''), 'Ramapura PHC Sector'),
        assigned_village = COALESCE(NULLIF(assigned_village, ''), 'Ramapura')
      WHERE role = 'asha'
    `);

    // 2. Mothers table extensions (geolocation + ASHA RMNCH+A clinical tracking)
    await addColumnIfMissing(conn, dbName, 'mothers', 'latitude', 'DOUBLE NULL');
    await addColumnIfMissing(conn, dbName, 'mothers', 'longitude', 'DOUBLE NULL');
    await addColumnIfMissing(conn, dbName, 'mothers', 'sub_center', 'VARCHAR(100) NULL');
    await addColumnIfMissing(conn, dbName, 'mothers', 'hamlet', 'VARCHAR(100) NULL');
    await addColumnIfMissing(conn, dbName, 'mothers', 'edd', 'VARCHAR(50) NULL');
    await addColumnIfMissing(conn, dbName, 'mothers', 'parity', 'INT DEFAULT 0');
    await addColumnIfMissing(conn, dbName, 'mothers', 'ifa_tablets_given', 'INT DEFAULT 0');
    await addColumnIfMissing(conn, dbName, 'mothers', 'tt_doses', 'INT DEFAULT 0');
    await addColumnIfMissing(conn, dbName, 'mothers', 'anc_visits_completed', 'INT DEFAULT 0');

    // Seed coordinates for existing mothers lacking lat/lng so they appear on Google Maps immediately
    const villageCoords = {
      ramapura: [12.8452, 77.5891],
      hosur: [12.7409, 77.8253],
      kanakapura: [12.5462, 77.4199],
      anekal: [12.7111, 77.6956],
      devanahalli: [13.2473, 77.7131],
    };
    const [existingMothers] = await conn.query('SELECT id, village, latitude, longitude, lmp, edd FROM mothers');
    for (const m of existingMothers) {
      if (m.latitude == null || m.longitude == null) {
        const key = (m.village || '').trim().toLowerCase();
        const base = villageCoords[key] || [12.9141, 77.6101];
        const offsetLat = ((m.id % 7) - 3) * 0.0042;
        const offsetLng = ((m.id % 5) - 2) * 0.0045;
        await conn.query('UPDATE mothers SET latitude = ?, longitude = ? WHERE id = ?', [
          Number((base[0] + offsetLat).toFixed(6)),
          Number((base[1] + offsetLng).toFixed(6)),
          m.id,
        ]);
      }
      if (!m.edd && m.lmp) {
        const parsed = new Date(m.lmp);
        if (!isNaN(parsed.getTime())) {
          parsed.setDate(parsed.getDate() + 280);
          const eddStr = parsed.toISOString().split('T')[0];
          await conn.query('UPDATE mothers SET edd = ? WHERE id = ?', [eddStr, m.id]);
        }
      }
    }

    // 3. Home Visits table
    await conn.query(`
      CREATE TABLE IF NOT EXISTS home_visits (
        id INT AUTO_INCREMENT PRIMARY KEY,
        mother_id INT NOT NULL,
        asha_user_id INT NULL,
        visit_date VARCHAR(20) NOT NULL,
        visit_time VARCHAR(20) DEFAULT '10:00',
        visit_type ENUM('ANC', 'PNC', 'Routine', 'Emergency') NOT NULL DEFAULT 'ANC',
        status ENUM('scheduled', 'completed', 'missed', 'cancelled') NOT NULL DEFAULT 'scheduled',
        bp_logged VARCHAR(50) NULL,
        weight_logged DOUBLE NULL,
        hb_logged DOUBLE NULL,
        temperature DOUBLE NULL,
        fetal_heart_rate INT NULL,
        urine_albumin VARCHAR(50) NULL,
        blood_sugar DOUBLE NULL,
        ifa_given INT DEFAULT 0,
        tt_given TINYINT(1) DEFAULT 0,
        meds_compliant TINYINT(1) DEFAULT 1,
        notes TEXT NULL,
        latitude DOUBLE NULL,
        longitude DOUBLE NULL,
        completed_at TIMESTAMP NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        INDEX idx_hv_date (visit_date),
        INDEX idx_hv_status (status),
        INDEX idx_hv_mother (mother_id),
        CONSTRAINT fk_hv_mother FOREIGN KEY (mother_id) REFERENCES mothers(id) ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    // 4. Daily Tasks table
    await conn.query(`
      CREATE TABLE IF NOT EXISTS daily_tasks (
        id INT AUTO_INCREMENT PRIMARY KEY,
        asha_user_id INT NULL,
        mother_id INT NULL,
        task_type VARCHAR(50) DEFAULT 'followup',
        title VARCHAR(255) NOT NULL,
        description TEXT NULL,
        priority ENUM('high', 'medium', 'low') DEFAULT 'medium',
        status ENUM('pending', 'completed') DEFAULT 'pending',
        due_date VARCHAR(20) NULL,
        completed_at TIMESTAMP NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        INDEX idx_dt_status (status),
        INDEX idx_dt_asha (asha_user_id),
        CONSTRAINT fk_dt_mother FOREIGN KEY (mother_id) REFERENCES mothers(id) ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    // 5. ASHA Reminders & Audio / IVR Logs table
    await conn.query(`
      CREATE TABLE IF NOT EXISTS asha_reminders (
        id INT AUTO_INCREMENT PRIMARY KEY,
        asha_user_id INT NULL,
        mother_id INT NOT NULL,
        channel ENUM('sms', 'whatsapp', 'ivr_voice', 'in_person') DEFAULT 'sms',
        reminder_type ENUM('anc', 'ifa', 'tt', 'followup', 'general') DEFAULT 'general',
        message TEXT NOT NULL,
        status ENUM('queued', 'sent', 'acknowledged') DEFAULT 'sent',
        scheduled_at VARCHAR(50) NULL,
        sent_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        INDEX idx_ar_mother (mother_id),
        CONSTRAINT fk_ar_mother FOREIGN KEY (mother_id) REFERENCES mothers(id) ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    // 6. ASHA Settings table (clinical alert thresholds & preferences)
    await conn.query(`
      CREATE TABLE IF NOT EXISTS asha_settings (
        id INT AUTO_INCREMENT PRIMARY KEY,
        asha_user_id INT NOT NULL UNIQUE,
        bp_systolic_threshold INT DEFAULT 140,
        bp_diastolic_threshold INT DEFAULT 90,
        hb_threshold DOUBLE DEFAULT 10.0,
        glucose_threshold DOUBLE DEFAULT 140,
        sms_reminders_enabled TINYINT(1) DEFAULT 1,
        ivr_reminders_enabled TINYINT(1) DEFAULT 1,
        preferred_language VARCHAR(10) DEFAULT 'en',
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    // 7. Audit Logs table (for mother deletion / clinical audit trail)
    await conn.query(`
      CREATE TABLE IF NOT EXISTS asha_audit_logs (
        id INT AUTO_INCREMENT PRIMARY KEY,
        asha_user_id INT NULL,
        asha_name VARCHAR(255) NULL,
        action VARCHAR(50) NOT NULL,
        entity_type VARCHAR(50) NOT NULL,
        entity_id INT NULL,
        entity_name VARCHAR(255) NULL,
        note TEXT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    // 8. Referrals extensions for Emergency Center resolution & severity
    await conn.query(`
      ALTER TABLE referrals
      MODIFY COLUMN status ENUM('initiated', 'dispatched', 'en_route', 'admitted', 'resolved') DEFAULT 'initiated'
    `);
    await addColumnIfMissing(conn, dbName, 'referrals', 'severity', "ENUM('critical', 'high', 'moderate') DEFAULT 'high'");
    await addColumnIfMissing(conn, dbName, 'referrals', 'resolution_note', 'TEXT NULL');
    await addColumnIfMissing(conn, dbName, 'referrals', 'resolved_at', 'TIMESTAMP NULL');

    // Seed initial daily tasks & home visits if completely empty so first login has real DB records tied to existing mothers
    const [taskCount] = await conn.query('SELECT COUNT(*) AS cnt FROM daily_tasks');
    const [visitCount] = await conn.query('SELECT COUNT(*) AS cnt FROM home_visits');
    const [ashaUsers] = await conn.query("SELECT id FROM users WHERE role = 'asha' LIMIT 1");
    const ashaUserId = ashaUsers[0]?.id || null;
    const [sampleMothers] = await conn.query('SELECT id, name, village, risk_level FROM mothers ORDER BY id ASC LIMIT 4');

    const todayStr = new Date().toISOString().split('T')[0];

    if (taskCount[0].cnt === 0 && sampleMothers.length > 0) {
      for (const m of sampleMothers.slice(0, 3)) {
        const isHigh = m.risk_level === 'red';
        await conn.query(
          `INSERT INTO daily_tasks (asha_user_id, mother_id, task_type, title, description, priority, status, due_date)
           VALUES (?, ?, ?, ?, ?, ?, 'pending', ?)`,
          [
            ashaUserId,
            m.id,
            isHigh ? 'bp_check' : 'anc_followup',
            isHigh ? `Urgent BP & Urine Albumin Check — ${m.name}` : `ANC & IFA Compliance Visit — ${m.name}`,
            `Village: ${m.village || 'Assigned Sector'}`,
            isHigh ? 'high' : 'medium',
            todayStr,
          ]
        );
      }
      console.log('Seeded initial daily_tasks from existing mothers');
    }

    if (visitCount[0].cnt === 0 && sampleMothers.length > 0) {
      for (let i = 0; i < Math.min(2, sampleMothers.length); i++) {
        const m = sampleMothers[i];
        await conn.query(
          `INSERT INTO home_visits (mother_id, asha_user_id, visit_date, visit_time, visit_type, status, notes)
           VALUES (?, ?, ?, ?, ?, 'scheduled', ?)`,
          [m.id, ashaUserId, todayStr, i === 0 ? '10:30' : '14:00', m.risk_level === 'red' ? 'Emergency' : 'ANC', 'Scheduled routine field check']
        );
      }
      console.log('Seeded initial home_visits from existing mothers');
    }

    console.log('ASHA real-DB migration completed successfully.');
  } finally {
    await conn.end();
  }
}

main().catch((err) => {
  console.error('Migration failed:', err);
  process.exit(1);
});
