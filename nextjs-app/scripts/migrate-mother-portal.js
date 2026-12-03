// Idempotent MySQL migration for Mother's Companion Module (mother_daily_habits & seeded journal)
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

function formatDateLocal(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function dateDaysAgo(days) {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return formatDateLocal(d);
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
      CREATE TABLE IF NOT EXISTS mother_daily_habits (
        id INT AUTO_INCREMENT PRIMARY KEY,
        mother_id INT NOT NULL,
        habit_date VARCHAR(10) NOT NULL,
        ifa_taken TINYINT(1) NOT NULL DEFAULT 0,
        hydration_done TINYINT(1) NOT NULL DEFAULT 0,
        walk_done TINYINT(1) NOT NULL DEFAULT 0,
        custom_habit_text VARCHAR(255) NULL,
        custom_habit_done TINYINT(1) NOT NULL DEFAULT 0,
        completed_count INT NOT NULL DEFAULT 0,
        streak_qualified TINYINT(1) NOT NULL DEFAULT 0,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        UNIQUE KEY uniq_mother_habit_date (mother_id, habit_date),
        INDEX idx_mdh_mother_date (mother_id, habit_date),
        CONSTRAINT fk_mdh_mother FOREIGN KEY (mother_id) REFERENCES mothers(id) ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);
    console.log('Verified table mother_daily_habits');

    const [preseededMothers] = await conn.query(
      'SELECT id, name, week FROM mothers WHERE is_preseeded = 1 ORDER BY id ASC'
    );

    const [existingHabits] = await conn.query('SELECT COUNT(*) AS cnt FROM mother_daily_habits');
    if (existingHabits[0].cnt === 0 && preseededMothers.length > 0) {
      const now = new Date();
      const prevMonthYear = now.getMonth() === 0 ? now.getFullYear() - 1 : now.getFullYear();
      const prevMonthIdx = now.getMonth() === 0 ? 11 : now.getMonth() - 1;

      for (const m of preseededMothers) {
        // Seed recent multi-day fire streaks + partial days in current month + a few days in previous month
        const offsets = [
          { daysAgo: 1, ifa: 1, hyd: 1, walk: 1 },
          { daysAgo: 2, ifa: 1, hyd: 1, walk: 1 },
          { daysAgo: 3, ifa: 1, hyd: 1, walk: 1 },
          { daysAgo: 4, ifa: 1, hyd: 1, walk: 0 }, // partial
          { daysAgo: 6, ifa: 1, hyd: 1, walk: 1 },
          { daysAgo: 7, ifa: 1, hyd: 1, walk: 1 },
        ];
        for (const item of offsets) {
          const dStr = dateDaysAgo(item.daysAgo);
          const count = item.ifa + item.hyd + item.walk;
          const qualified = count === 3 ? 1 : 0;
          await conn.query(
            `INSERT IGNORE INTO mother_daily_habits
             (mother_id, habit_date, ifa_taken, hydration_done, walk_done, completed_count, streak_qualified)
             VALUES (?, ?, ?, ?, ?, ?, ?)`,
            [m.id, dStr, item.ifa, item.hyd, item.walk, count, qualified]
          );
        }

        // Seed 3 historical completed days in the previous calendar month for multi-month calendar verification
        for (const dayOfMonth of [12, 13, 18]) {
          const prevDate = `${prevMonthYear}-${String(prevMonthIdx + 1).padStart(2, '0')}-${String(dayOfMonth).padStart(2, '0')}`;
          await conn.query(
            `INSERT IGNORE INTO mother_daily_habits
             (mother_id, habit_date, ifa_taken, hydration_done, walk_done, completed_count, streak_qualified)
             VALUES (?, ?, 1, 1, 1, 3, 1)`,
            [m.id, prevDate]
          );
        }
      }
      console.log(`Seeded sample daily habit streaks for ${preseededMothers.length} pre-seeded mothers`);
    } else {
      console.log(`Skipped habit seeding (${existingHabits[0].cnt} rows already exist)`);
    }

    const [existingJournals] = await conn.query('SELECT COUNT(*) AS cnt FROM journal_entries');
    if (existingJournals[0].cnt === 0 && preseededMothers.length > 0) {
      const sampleEntries = [
        {
          daysAgo: 2,
          mood: 'Grateful',
          text: 'Took my iron tablet after lunch with lemon water and went for a quiet evening walk with family. Feeling calmer and more hopeful.',
          symptoms: ['Mild fatigue'],
        },
        {
          daysAgo: 5,
          mood: 'Joyful',
          text: 'Felt gentle baby movements after dinner today. Really comforting to track everything here and stay ready for my next ANC visit.',
          symptoms: [],
        },
      ];
      for (const m of preseededMothers) {
        for (const entry of sampleEntries) {
          const dStr = dateDaysAgo(entry.daysAgo);
          await conn.query(
            `INSERT INTO journal_entries (mother_id, date, mood, text, symptoms) VALUES (?, ?, ?, ?, ?)`,
            [m.id, dStr, entry.mood, entry.text, JSON.stringify(entry.symptoms)]
          );
        }
      }
      console.log(`Seeded sample journal entries for ${preseededMothers.length} pre-seeded mothers`);
    } else {
      console.log(`Skipped journal seeding (${existingJournals[0].cnt} rows already exist)`);
    }

    const [counts] = await conn.query(
      `SELECT m.id, m.name, m.is_preseeded, COUNT(h.id) AS habit_days
       FROM mothers m
       LEFT JOIN mother_daily_habits h ON h.mother_id = m.id
       GROUP BY m.id, m.name, m.is_preseeded
       ORDER BY m.id ASC`
    );
    console.table(counts);
  } finally {
    await conn.end();
  }
}

main().catch((err) => {
  console.error('Migration failed:', err);
  process.exit(1);
});
