// ═════════════════════════════════════════════════════════════════════
// KANNAMMA — Edge-Compatible Cryptographic Session Token & Cookie Tools
// Uses standard Web Crypto API (supported in Node.js 18+ and Next.js Edge)
// ═════════════════════════════════════════════════════════════════════

export type UserRole = 'admin' | 'asha' | 'doctor' | 'anc';

export interface SignedSessionPayload {
  token: string;
  userId: number;
  role: UserRole;
  mustChangePassword: boolean;
}

const DEFAULT_SECRET = 'kannamma_secure_session_secret_key_change_in_production_2026';

function getSecret(): string {
  return process.env.SESSION_SECRET || DEFAULT_SECRET;
}

/**
 * Computes an HMAC-SHA256 hex signature using Web Crypto API.
 */
export async function signHmac(secret: string, data: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const signature = await crypto.subtle.sign('HMAC', key, enc.encode(data));
  return Array.from(new Uint8Array(signature))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

/**
 * Creates a signed cookie string:
 * Format: {token}:{userId}:{role}:{mustChangePassword}:{hmac_signature}
 */
export async function createSignedCookieValue(payload: SignedSessionPayload): Promise<string> {
  const secret = getSecret();
  const data = `${payload.token}:${payload.userId}:${payload.role}:${payload.mustChangePassword ? '1' : '0'}`;
  const signature = await signHmac(secret, data);
  return `${data}:${signature}`;
}

/**
 * Verifies a signed cookie string using constant-time comparison.
 */
export async function verifySignedCookieValue(
  cookieValue: string | undefined | null
): Promise<SignedSessionPayload | null> {
  if (!cookieValue || typeof cookieValue !== 'string') return null;

  const parts = cookieValue.split(':');
  if (parts.length !== 5) return null;

  const [token, userIdStr, roleStr, mustChangeStr, providedSig] = parts;
  const userId = parseInt(userIdStr, 10);
  if (isNaN(userId)) return null;

  const validRoles: UserRole[] = ['admin', 'asha', 'doctor', 'anc'];
  if (!validRoles.includes(roleStr as UserRole)) return null;

  const secret = getSecret();
  const data = `${token}:${userIdStr}:${roleStr}:${mustChangeStr}`;
  const expectedSig = await signHmac(secret, data);

  // Constant-time length and character check
  if (providedSig.length !== expectedSig.length) return null;
  let match = 0;
  for (let i = 0; i < providedSig.length; i++) {
    match |= providedSig.charCodeAt(i) ^ expectedSig.charCodeAt(i);
  }
  if (match !== 0) return null;

  return {
    token,
    userId,
    role: roleStr as UserRole,
    mustChangePassword: mustChangeStr === '1',
  };
}
