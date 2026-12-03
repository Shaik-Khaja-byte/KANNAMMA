// ═════════════════════════════════════════════════════════════════════
// KANNAMMA — Server-Side Authentication & Session Management
// ═════════════════════════════════════════════════════════════════════

import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { NextRequest, NextResponse } from 'next/server';
import { query, execute } from './mysql';
import {
  createSignedCookieValue,
  verifySignedCookieValue,
  UserRole,
  SignedSessionPayload,
} from './sessionToken';
import { RowDataPacket } from 'mysql2';

export type { UserRole };
export type UserStatus = 'active' | 'disabled';

export interface User {
  id: number;
  username: string;
  phone: string | null;
  name: string;
  role: UserRole;
  worker_id: string | null;
  license_number: string | null;
  facility_code: string | null;
  status: UserStatus;
  must_change_password: boolean;
  created_at: string | Date;
  updated_at?: string | Date;
}

export interface UserRow extends RowDataPacket, User {
  password_hash: string;
}

export interface SessionRow extends RowDataPacket {
  id: number;
  token_hash: string;
  user_id: number;
  expires_at: Date;
  created_at: Date;
  username: string;
  phone: string | null;
  name: string;
  role: UserRole;
  worker_id: string | null;
  license_number: string | null;
  facility_code: string | null;
  status: UserStatus;
  must_change_password: boolean;
}

export const SESSION_COOKIE_NAME = 'kannamma_session';
export const SESSION_DURATION_MS = 7 * 24 * 60 * 60 * 1000; // 7 days
export const BCRYPT_SALT_ROUNDS = 12;

export const SESSION_COOKIE_OPTIONS = {
  name: SESSION_COOKIE_NAME,
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'lax' as const,
  path: '/',
  maxAge: 7 * 24 * 60 * 60, // in seconds
};

// ── CRYPTOGRAPHIC & PASSWORD HELPERS ─────────────────────────

export async function hashPassword(password: string): Promise<string> {
  if (!password || password.length < 8) {
    throw new Error('Password must be at least 8 characters long');
  }
  return bcrypt.hash(password, BCRYPT_SALT_ROUNDS);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  if (!password || !hash) return false;
  return bcrypt.compare(password, hash);
}

export function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function normalizeUsername(identifier: string): string {
  return identifier.trim().toLowerCase();
}

// ── SESSION MANAGEMENT ────────────────────────────────────────

/**
 * Creates a server-side session in MySQL and returns both the raw token and signed cookie value.
 */
export async function createSession(
  user: User
): Promise<{ token: string; cookieValue: string; expiresAt: Date }> {
  const token = crypto.randomBytes(32).toString('hex');
  const tokenHash = hashToken(token);
  const expiresAt = new Date(Date.now() + SESSION_DURATION_MS);

  await execute(
    'INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)',
    [tokenHash, user.id, expiresAt]
  );

  const cookiePayload: SignedSessionPayload = {
    token,
    userId: user.id,
    role: user.role,
    mustChangePassword: user.must_change_password,
  };

  const cookieValue = await createSignedCookieValue(cookiePayload);

  return { token, cookieValue, expiresAt };
}

/**
 * Validates a plaintext session token against MySQL.
 * Returns safe User entity if valid and active, or null.
 */
export async function validateSessionToken(token: string): Promise<User | null> {
  if (!token || typeof token !== 'string') return null;

  const tokenHash = hashToken(token);
  const rows = await query<SessionRow[]>(
    `SELECT 
      s.id as session_id, s.token_hash, s.expires_at,
      u.id, u.username, u.phone, u.name, u.role, u.worker_id,
      u.license_number, u.facility_code, u.status, u.must_change_password, u.created_at
    FROM sessions s
    JOIN users u ON s.user_id = u.id
    WHERE s.token_hash = ? AND s.expires_at > NOW()`,
    [tokenHash]
  );

  if (!rows || rows.length === 0) {
    return null;
  }

  const session = rows[0];

  // If user account is disabled, invalidate this session immediately
  if (session.status !== 'active') {
    await execute('DELETE FROM sessions WHERE token_hash = ?', [tokenHash]);
    return null;
  }

  return {
    id: session.id,
    username: session.username,
    phone: session.phone,
    name: session.name,
    role: session.role,
    worker_id: session.worker_id,
    license_number: session.license_number,
    facility_code: session.facility_code,
    status: session.status,
    must_change_password: Boolean(session.must_change_password),
    created_at: session.created_at,
  };
}

/**
 * Revokes a session by deleting its record from MySQL.
 */
export async function revokeSession(token: string): Promise<void> {
  if (!token) return;
  const tokenHash = hashToken(token);
  await execute('DELETE FROM sessions WHERE token_hash = ?', [tokenHash]);
}

/**
 * Revokes all sessions belonging to a specific user.
 */
export async function revokeAllUserSessions(userId: number): Promise<void> {
  await execute('DELETE FROM sessions WHERE user_id = ?', [userId]);
}

// ── BRUTE FORCE DEFENSE & RATE LIMITING ──────────────────────

export async function recordLoginAttempt(
  identifier: string,
  ip: string = '127.0.0.1',
  success: boolean
): Promise<void> {
  try {
    const cleanId = normalizeUsername(identifier);
    await execute(
      'INSERT INTO login_attempts (identifier, ip_address, success) VALUES (?, ?, ?)',
      [cleanId, ip.substring(0, 45), success ? 1 : 0]
    );
  } catch (err) {
    console.error('Failed to record login attempt:', err);
  }
}

export async function checkRateLimit(
  identifier: string,
  ip: string = '127.0.0.1'
): Promise<{ blocked: boolean; retryAfterSeconds?: number }> {
  try {
    const cleanId = normalizeUsername(identifier);
    const rows = await query<(RowDataPacket & { cnt: number })[]>(
      `SELECT COUNT(*) as cnt 
       FROM login_attempts 
       WHERE (identifier = ? OR ip_address = ?)
         AND success = 0 
         AND attempt_time > DATE_SUB(NOW(), INTERVAL 15 MINUTE)`,
      [cleanId, ip.substring(0, 45)]
    );

    const failCount = rows[0]?.cnt || 0;
    if (failCount >= 5) {
      return { blocked: true, retryAfterSeconds: 900 };
    }
    return { blocked: false };
  } catch (err) {
    console.error('Error checking rate limit:', err);
    return { blocked: false };
  }
}

// ── BOOTSTRAP ADMINISTRATOR ──────────────────────────────────

export async function ensureBootstrapAdmin(): Promise<{ initialized: boolean; message: string }> {
  const existingAdmins = await query<(RowDataPacket & { cnt: number })[]>(
    "SELECT COUNT(*) as cnt FROM users WHERE role = 'admin'"
  );

  if (existingAdmins[0]?.cnt > 0) {
    return { initialized: false, message: 'Administrator already configured' };
  }

  const username = process.env.ADMIN_BOOTSTRAP_USERNAME;
  const password = process.env.ADMIN_BOOTSTRAP_PASSWORD;

  if (!username || !password) {
    throw new Error(
      'Missing bootstrap administrator configuration. ' +
      'Please define ADMIN_BOOTSTRAP_USERNAME and ADMIN_BOOTSTRAP_PASSWORD in your environment variables.'
    );
  }

  if (password.length < 8) {
    throw new Error('ADMIN_BOOTSTRAP_PASSWORD must be at least 8 characters long.');
  }

  const normalizedUser = normalizeUsername(username);
  const passwordHash = await hashPassword(password);

  await execute(
    `INSERT INTO users (username, name, role, password_hash, status, must_change_password)
     VALUES (?, ?, 'admin', ?, 'active', 1)`,
    [normalizedUser, 'System Administrator', passwordHash]
  );

  return {
    initialized: true,
    message: `Initial administrator '${normalizedUser}' created successfully with mandatory first-login password change.`,
  };
}

// ── CENTRALIZED API AUTHORIZATION HELPERS ─────────────────────

/**
 * Extracts raw session token from request cookies or Authorization header.
 */
export async function getSessionTokenFromRequest(request: NextRequest): Promise<string | null> {
  const cookieValue = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  if (cookieValue) {
    const verified = await verifySignedCookieValue(cookieValue);
    if (verified?.token) {
      return verified.token;
    }
  }

  const authHeader = request.headers.get('authorization');
  if (authHeader && authHeader.toLowerCase().startsWith('bearer ')) {
    return authHeader.substring(7).trim();
  }

  return null;
}

/**
 * Validates request session and enforces role authorization on server API endpoints.
 */
export async function requireAuth(
  request: NextRequest,
  allowedRoles?: UserRole[]
): Promise<{ user: User } | { errorResponse: NextResponse }> {
  const token = await getSessionTokenFromRequest(request);

  if (!token) {
    return {
      errorResponse: NextResponse.json(
        { error: 'Authentication required. Please sign in.' },
        { status: 401 }
      ),
    };
  }

  const user = await validateSessionToken(token);

  if (!user) {
    return {
      errorResponse: NextResponse.json(
        { error: 'Session invalid or expired. Please sign in again.' },
        { status: 401 }
      ),
    };
  }

  if (user.status !== 'active') {
    return {
      errorResponse: NextResponse.json(
        { error: 'Account has been disabled. Contact an administrator.' },
        { status: 403 }
      ),
    };
  }

  // Enforce password change requirement on privileged routes
  if (user.must_change_password) {
    const pathname = request.nextUrl.pathname;
    const isExempt =
      pathname === '/api/auth/change-password' ||
      pathname === '/api/auth/logout' ||
      pathname === '/api/auth/me';

    if (!isExempt) {
      return {
        errorResponse: NextResponse.json(
          {
            error: 'Password change required before accessing system functions.',
            must_change_password: true,
          },
          { status: 428 } // Precondition Required
        ),
      };
    }
  }

  // Check role permissions if specified
  if (allowedRoles && allowedRoles.length > 0 && !allowedRoles.includes(user.role)) {
    return {
      errorResponse: NextResponse.json(
        { error: 'Access forbidden: insufficient role permissions.' },
        { status: 403 }
      ),
    };
  }

  return { user };
}
