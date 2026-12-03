// ═════════════════════════════════════════════════════════════════════
// KANNAMMA — Primary Database Access Layer (MySQL 8.0)
// Transitioned from legacy SQLite to MySQL per Phase 1 Architecture
// ═════════════════════════════════════════════════════════════════════

import { getPool, query, execute, withTransaction, checkDatabaseConnection } from './mysql';

export {
  getPool,
  query,
  execute,
  withTransaction,
  checkDatabaseConnection,
};

export default getPool;
