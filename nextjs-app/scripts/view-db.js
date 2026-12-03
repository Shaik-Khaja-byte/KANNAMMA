const Database = require('better-sqlite3');
const path = require('path');

const dbPath = path.join(process.cwd(), 'database', 'kannamma.db');

console.log('\n=============================================================');
console.log('  KANNAMMA Persistent SQLite Database Inspector (CLI)');
console.log('=============================================================');
console.log(` Database File: ${dbPath}\n`);

try {
  const db = new Database(dbPath, { readonly: true });
  
  const tables = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'").all();
  
  if (tables.length === 0) {
    console.log('No tables found. Make sure the application has been launched once to initialize the database.');
    process.exit(0);
  }

  tables.forEach(({ name }) => {
    const countRes = db.prepare(`SELECT COUNT(*) as count FROM ${name}`).get();
    console.log(`\n--- TABLE: ${name.toUpperCase()} (Total Rows: ${countRes.count}) ---`);
    
    const rows = db.prepare(`SELECT * FROM ${name} ORDER BY id DESC LIMIT 5`).all();
    if (rows.length === 0) {
      console.log('  [Empty table]');
    } else {
      console.table(rows);
    }
  });

  console.log('\n=============================================================');
  console.log('  SQLite Query Execution Successful!');
  console.log('=============================================================\n');
} catch (err) {
  console.error('Error reading SQLite database:', err.message);
}
