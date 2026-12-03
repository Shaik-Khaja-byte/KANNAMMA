// ═════════════════════════════════════════════════════════════════════
// KANNAMMA — Database Initialization & Admin Bootstrap CLI Script
// ═════════════════════════════════════════════════════════════════════

const path = require('path');
const fs = require('fs');
const bcrypt = require('bcryptjs');

async function initDatabase() {
  console.log('\n=============================================================');
  console.log('  KANNAMMA — MySQL Database Setup & Bootstrap');
  console.log('=============================================================');

  // Load environment variables from .env or .env.local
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

  loadEnv(path.join(process.cwd(), '.env'));
  loadEnv(path.join(process.cwd(), '.env.local'));

  const mysql = require('mysql2/promise');
  const dbHost = process.env.DB_HOST || '127.0.0.1';
  const dbPort = parseInt(process.env.DB_PORT || '3306', 10);
  const dbUser = process.env.DB_USER;
  const dbPassword = process.env.DB_PASSWORD || '';
  const dbName = process.env.DB_NAME || 'kannamma_db';

  if (!dbUser) {
    console.error('\n[✗] Configuration Error: DB_USER is not set in environment variables.');
    console.error('    Please configure .env or .env.local before running setup.');
    process.exit(1);
  }

  console.log(`[*] Connecting to MySQL at ${dbHost}:${dbPort} as '${dbUser}'...`);

  let connection;
  try {
    connection = await mysql.createConnection({
      host: dbHost,
      port: dbPort,
      user: dbUser,
      password: dbPassword,
      multipleStatements: true,
    });
    console.log('[✓] Connected to MySQL server.');

    // 1. Create database and use it
    await connection.query(`CREATE DATABASE IF NOT EXISTS \`${dbName}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;`);
    await connection.query(`USE \`${dbName}\`;`);
    console.log(`[✓] Target database '${dbName}' ready.`);

    // 2. Execute schema.sql
    const schemaPath = path.join(process.cwd(), 'database', 'schema.sql');
    if (fs.existsSync(schemaPath)) {
      const schemaSql = fs.readFileSync(schemaPath, 'utf8');
      await connection.query(schemaSql);
      console.log('[✓] Applied database/schema.sql tables and indexes.');
    } else {
      console.warn('[!] database/schema.sql not found.');
    }

    // 3. Bootstrap Administrator Check
    const [adminRows] = await connection.query("SELECT id, username FROM users WHERE role = 'admin' LIMIT 1");

    if (adminRows.length > 0) {
      console.log(`[i] Administrator account already exists: '${adminRows[0].username}'. Skipping bootstrap.`);
    } else {
      const adminUser = process.env.ADMIN_BOOTSTRAP_USERNAME;
      const adminPass = process.env.ADMIN_BOOTSTRAP_PASSWORD;

      if (!adminUser || !adminPass) {
        console.warn('\n[!] Note: ADMIN_BOOTSTRAP_USERNAME or ADMIN_BOOTSTRAP_PASSWORD not set.');
        console.warn('    No initial administrator created. Set these variables in .env and rerun.\n');
      } else {
        if (adminPass.length < 8) {
          console.error('[✗] ADMIN_BOOTSTRAP_PASSWORD must be at least 8 characters long.');
          process.exit(1);
        }

        const normalizedUser = adminUser.trim().toLowerCase();
        const hash = await bcrypt.hash(adminPass, 12);

        await connection.execute(
          `INSERT INTO users (username, name, role, password_hash, status, must_change_password)
           VALUES (?, ?, 'admin', ?, 'active', 1)`,
          [normalizedUser, 'System Administrator', hash]
        );

        console.log(`[✓] Created default administrator: '${normalizedUser}'`);
        console.log('    [!] Status: must_change_password is set to TRUE.');
        console.log('    The administrator will be prompted to set a new password upon first login.');
      }
    }

    console.log('\n=============================================================');
    console.log('  Database setup completed successfully!');
    console.log('=============================================================\n');
  } catch (err) {
    console.error('\n[✗] Database Initialization Failed:');
    console.error(`    ${err.message}\n`);
    process.exit(1);
  } finally {
    if (connection) await connection.end();
  }
}

initDatabase().catch((err) => {
  console.error('Fatal initialization error:', err);
  process.exit(1);
});
