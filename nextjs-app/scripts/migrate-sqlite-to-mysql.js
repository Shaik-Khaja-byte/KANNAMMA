// ═════════════════════════════════════════════════════════════════════
// KANNAMMA — Repeatable SQLite to MySQL Data Migration Script
// ═════════════════════════════════════════════════════════════════════

const path = require('path');
const fs = require('fs');

async function runMigration() {
  console.log('\n=============================================================');
  console.log('  KANNAMMA — SQLite to MySQL Migration Utility');
  console.log('=============================================================');

  // Load environment variables from .env or .env.local if available
  const envPath = path.join(process.cwd(), '.env');
  const envLocalPath = path.join(process.cwd(), '.env.local');

  function loadEnv(filePath) {
    if (fs.existsSync(filePath)) {
      const content = fs.readFileSync(filePath, 'utf8');
      content.split('\n').forEach((line) => {
        const trimmed = line.trim();
        if (trimmed && !trimmed.startsWith('#')) {
          const [key, ...vals] = trimmed.split('=');
          if (key && vals.length > 0) {
            process.env[key.trim()] = vals.join('=').trim().replace(/^["']|["']$/g, '');
          }
        }
      });
    }
  }

  loadEnv(envPath);
  loadEnv(envLocalPath);

  const dbPath = path.join(process.cwd(), 'database', 'kannamma.db');
  if (!fs.existsSync(dbPath)) {
    console.log(`[!] SQLite database file not found at: ${dbPath}`);
    console.log('    Nothing to migrate. Skipping.');
    return;
  }

  let sqliteDb;
  try {
    const Database = require('better-sqlite3');
    sqliteDb = new Database(dbPath, { readonly: true });
    console.log(`[✓] Opened existing SQLite database: ${dbPath}`);
  } catch (err) {
    console.error(`[!] Failed to open SQLite database:`, err.message);
    return;
  }

  // Connect to MySQL
  const mysql = require('mysql2/promise');
  const dbHost = process.env.DB_HOST || '127.0.0.1';
  const dbPort = parseInt(process.env.DB_PORT || '3306', 10);
  const dbUser = process.env.DB_USER || 'root';
  const dbPassword = process.env.DB_PASSWORD || '';
  const dbName = process.env.DB_NAME || 'kannamma_db';

  console.log(`[*] Connecting to MySQL at ${dbHost}:${dbPort} as '${dbUser}'...`);

  let mysqlConn;
  try {
    mysqlConn = await mysql.createConnection({
      host: dbHost,
      port: dbPort,
      user: dbUser,
      password: dbPassword,
      multipleStatements: true,
    });
    console.log('[✓] Connected to MySQL server.');

    // Ensure database exists
    await mysqlConn.query(`CREATE DATABASE IF NOT EXISTS \`${dbName}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;`);
    await mysqlConn.query(`USE \`${dbName}\`;`);
    console.log(`[✓] Using database '${dbName}'.`);

    // Run schema
    const schemaPath = path.join(process.cwd(), 'database', 'schema.sql');
    if (fs.existsSync(schemaPath)) {
      const schemaSql = fs.readFileSync(schemaPath, 'utf8');
      await mysqlConn.query(schemaSql);
      console.log('[✓] Schema verified / initialized in MySQL.');
    }
  } catch (err) {
    console.error('\n[✗] MySQL Connection Failed:');
    console.error(`    ${err.message}`);
    console.error('\n    Please ensure your MySQL credentials in .env or .env.local are configured:');
    console.error('    DB_HOST=127.0.0.1');
    console.error('    DB_PORT=3306');
    console.error('    DB_USER=root');
    console.error('    DB_PASSWORD=your_password');
    console.error('    DB_NAME=kannamma_db\n');
    process.exit(1);
  }

  // Helper to copy rows
  async function migrateTable(tableName, columns, conflictCol = 'id') {
    try {
      const rows = sqliteDb.prepare(`SELECT * FROM ${tableName}`).all();
      if (rows.length === 0) {
        console.log(`  - ${tableName}: 0 rows found in SQLite. Skipping.`);
        return;
      }

      let inserted = 0;
      for (const row of rows) {
        const cols = columns.filter((c) => row[c] !== undefined);
        const placeholders = cols.map(() => '?').join(', ');
        const values = cols.map((c) => row[c]);

        const updateSet = cols
          .filter((c) => c !== conflictCol)
          .map((c) => `\`${c}\` = VALUES(\`${c}\`)`)
          .join(', ');

        const sql = `
          INSERT INTO \`${tableName}\` (${cols.map((c) => `\`${c}\``).join(', ')})
          VALUES (${placeholders})
          ON DUPLICATE KEY UPDATE ${updateSet || 'id=id'}
        `;

        await mysqlConn.execute(sql, values);
        inserted++;
      }
      console.log(`  [✓] ${tableName}: Migrated ${inserted} records into MySQL.`);
    } catch (err) {
      console.warn(`  [!] Warning on table ${tableName}: ${err.message}`);
    }
  }

  console.log('\n[*] Migrating tables from SQLite to MySQL...');

  await migrateTable('mothers', [
    'id', 'name', 'age', 'husband_name', 'phone', 'alt_phone', 'address', 'village',
    'district', 'aadhaar', 'week', 'gravida', 'lmp', 'existing_conditions', 'risk_level',
    'risk_score', 'blood_group', 'hb_level', 'bp', 'weight', 'glucose_level', 'diabetes',
    'allergies', 'prescriptions_text', 'emergency_contact', 'nearest_hospital',
    'assigned_doctor', 'assigned_asha_id', 'assigned_asha_name', 'transport_available',
    'next_anc', 'compliance_rate', 'ai_risk_explanation', 'doctor_notes', 'ring_connected',
    'ring_battery', 'ring_signal', 'last_sync', 'missed_checkins', 'missed_meds_count',
    'created_at', 'updated_at'
  ]);

  await migrateTable('appointments', [
    'id', 'mother_id', 'mother_name', 'date', 'time', 'type', 'assigned_doctor',
    'assigned_asha_id', 'status', 'location', 'notes', 'created_at'
  ]);

  await migrateTable('prescriptions', [
    'id', 'patient_id', 'patient_name', 'date', 'diet_notes', 'doctor_signature', 'created_at'
  ]);

  await migrateTable('prescription_medicines', [
    'id', 'prescription_id', 'name', 'dosage', 'duration', 'instructions'
  ]);

  await migrateTable('consultations', [
    'id', 'patient_id', 'patient_name', 'date', 'notes', 'language', 'voice_dictated',
    'recommendations', 'follow_up_weeks', 'created_at'
  ]);

  await migrateTable('reports', [
    'id', 'mother_id', 'mother_name', 'category', 'file_name', 'file_size', 'date',
    'verified', 'verified_by', 'notes', 'status', 'created_at'
  ]);

  await migrateTable('referrals', [
    'id', 'mother_id', 'mother_name', 'reason', 'source_phc', 'target_hospital',
    'doctor_in_charge', 'escort_asha', 'status', 'eta_minutes', 'created_at'
  ]);

  await migrateTable('referral_logs', [
    'id', 'referral_id', 'time', 'text'
  ]);

  await migrateTable('messages', [
    'id', 'sender_type', 'sender_id', 'recipient_id', 'recipient_name', 'recipient_type',
    'content', 'read', 'module', 'created_at'
  ]);

  await migrateTable('check_ins', [
    'id', 'mother_id', 'answers', 'alerts', 'created_at'
  ]);

  await migrateTable('journal_entries', [
    'id', 'mother_id', 'date', 'mood', 'text', 'symptoms', 'created_at'
  ]);

  console.log('\n[✓] Migration completed successfully!');
  console.log('    SQLite data is preserved in database/kannamma.db and replicated into MySQL.');
  console.log('=============================================================\n');

  await mysqlConn.end();
  sqliteDb.close();
}

runMigration().catch((err) => {
  console.error('Fatal migration error:', err);
  process.exit(1);
});
