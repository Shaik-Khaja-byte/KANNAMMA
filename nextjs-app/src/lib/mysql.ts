// ═════════════════════════════════════════════════════════════════════
// KANNAMMA — MySQL Connection Pool & Query Data Access Layer
// ═════════════════════════════════════════════════════════════════════

import mysql, { Pool, PoolConnection, RowDataPacket, ResultSetHeader } from 'mysql2/promise';

let pool: Pool | null = null;

export interface DbConfig {
  host: string;
  port: number;
  user: string;
  password?: string;
  database: string;
}

export function getDbConfig(): DbConfig {
  const host = process.env.DB_HOST || '127.0.0.1';
  const port = parseInt(process.env.DB_PORT || '3306', 10);
  const user = process.env.DB_USER;
  const password = process.env.DB_PASSWORD;
  const database = process.env.DB_NAME || 'kannamma_db';

  if (!user) {
    throw new Error(
      'Database configuration error: DB_USER is not defined in environment variables. ' +
      'Please check your .env or .env.local file.'
    );
  }

  return {
    host,
    port,
    user,
    password: password || '',
    database,
  };
}

export function getPool(): Pool {
  if (!pool) {
    const config = getDbConfig();
    pool = mysql.createPool({
      host: config.host,
      port: config.port,
      user: config.user,
      password: config.password,
      database: config.database,
      waitForConnections: true,
      connectionLimit: 15,
      maxIdle: 10,
      idleTimeout: 60000,
      queueLimit: 0,
      enableKeepAlive: true,
      keepAliveInitialDelay: 0,
      namedPlaceholders: false,
    });
  }
  return pool;
}

/**
 * Execute a parameterized SELECT query returning typed rows.
 */
export async function query<T extends RowDataPacket[]>(
  sql: string,
  params: unknown[] = []
): Promise<T> {
  const p = getPool();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [rows] = await p.query<T>(sql, params as any);
  return rows;
}

/**
 * Execute a parameterized query (INSERT, UPDATE, DELETE) returning ResultSetHeader.
 */
export async function execute(
  sql: string,
  params: unknown[] = []
): Promise<ResultSetHeader> {
  const p = getPool();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [result] = await p.execute<ResultSetHeader>(sql, params as any);
  return result;
}

/**
 * Execute database operations within an ACID transaction.
 */
export async function withTransaction<T>(
  callback: (connection: PoolConnection) => Promise<T>
): Promise<T> {
  const p = getPool();
  const connection = await p.getConnection();
  await connection.beginTransaction();

  try {
    const result = await callback(connection);
    await connection.commit();
    return result;
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

/**
 * Check if MySQL connection is healthy and responsive.
 */
export async function checkDatabaseConnection(): Promise<{ ok: boolean; message?: string }> {
  try {
    const p = getPool();
    const [rows] = await p.query('SELECT 1 as connected');
    if (Array.isArray(rows) && rows.length > 0) {
      return { ok: true };
    }
    return { ok: false, message: 'No response from database' };
  } catch (err: unknown) {
    const error = err as Error;
    return { ok: false, message: error.message };
  }
}

export default getPool;
