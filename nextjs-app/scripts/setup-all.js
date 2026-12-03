// Runs all idempotent MySQL initialization, migration, and demo seed scripts in order
const { execFileSync } = require('child_process');
const path = require('path');

const scripts = [
  'init-mysql.js',
  'migrate-asha-real.js',
  'migrate-doctor-referral.js',
  'migrate-longitudinal-vitals.js',
  'seed-preseeded-doctor-demo.js',
  'migrate-anc-center.js',
  'migrate-mother-portal.js',
  'migrate-translator.js',
  'migrate-hybrid-rag.js',
];

for (const script of scripts) {
  const fullPath = path.join(__dirname, script);
  console.log(`\n==> Running ${script}...`);
  execFileSync(process.execPath, [fullPath], { stdio: 'inherit' });
}

console.log('\nAll Kannamma database migrations and seeds are up to date.');
