// Idempotent MySQL migration for persistent translation_cache table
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

async function main() {
  loadEnv();
  const conn = await mysql.createConnection({
    host: process.env.DB_HOST || '127.0.0.1',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'kannamma_db',
  });

  try {
    await conn.query(`
      CREATE TABLE IF NOT EXISTS translation_cache (
        id INT AUTO_INCREMENT PRIMARY KEY,
        source_hash VARCHAR(64) NOT NULL,
        source_lang VARCHAR(10) NOT NULL DEFAULT 'en',
        target_lang VARCHAR(10) NOT NULL,
        source_text MEDIUMTEXT NOT NULL,
        translated_text MEDIUMTEXT NOT NULL,
        provider VARCHAR(50) DEFAULT 'mymemory',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        UNIQUE KEY uniq_trans_pair (source_hash, source_lang, target_lang),
        INDEX idx_trans_lang (target_lang)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);
    const [rows] = await conn.query('SELECT COUNT(*) AS cnt FROM translation_cache');
    console.log(`Verified translation_cache (${rows[0].cnt} cached rows)`);
  } finally {
    await conn.end();
  }
}

main().catch((err) => {
  console.error('Translation cache migration failed:', err);
  process.exit(1);
});
