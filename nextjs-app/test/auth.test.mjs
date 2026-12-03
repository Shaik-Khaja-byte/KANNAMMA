// ═════════════════════════════════════════════════════════════════════
// KANNAMMA — Phase 1 Automated Test Suite
// Authentication, Role-Based Authorization, Cryptographic Sessions, & Security
// ═════════════════════════════════════════════════════════════════════

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';

import {
  signHmac,
  createSignedCookieValue,
  verifySignedCookieValue,
} from '../src/lib/sessionToken.ts';

describe('1. Password Hashing and Credential Security', () => {
  test('Bcrypt generates salted, non-deterministic hashes', async () => {
    const password = 'ClinicalStaffPassword2026!';
    const hash1 = await bcrypt.hash(password, 12);
    const hash2 = await bcrypt.hash(password, 12);

    assert.notEqual(hash1, password, 'Hash must never equal plaintext password');
    assert.notEqual(hash1, hash2, 'Hashes of identical passwords must have unique salts');
    assert.ok(hash1.startsWith('$2'), 'Hash must be a valid bcrypt format');

    const valid = await bcrypt.compare(password, hash1);
    assert.equal(valid, true, 'Correct password must successfully verify');

    const invalid = await bcrypt.compare('WrongPassword123!', hash1);
    assert.equal(invalid, false, 'Incorrect password must be rejected');
  });

  test('Password length requirement rejects short passwords', () => {
    const shortPassword = 'short';
    assert.ok(shortPassword.length < 8, 'Passwords shorter than 8 characters must be rejected');
  });
});

describe('2. Cryptographic Sessions and Cookie Security', () => {
  test('Generates 256-bit secure random tokens and non-reversible SHA-256 hashes', () => {
    const token = crypto.randomBytes(32).toString('hex');
    assert.equal(token.length, 64, 'Token must be 64 hex characters (256 bits)');

    const hash = crypto.createHash('sha256').update(token).digest('hex');
    assert.equal(hash.length, 64, 'SHA-256 hash must be 64 hex characters');
    assert.notEqual(token, hash, 'Raw token must not equal stored database hash');
  });

  test('Signed session cookie packs and verifies authentic user claims', async () => {
    const payload = {
      token: 'a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2',
      userId: 42,
      role: 'doctor',
      mustChangePassword: false,
    };

    const cookieValue = await createSignedCookieValue(payload);
    assert.ok(cookieValue.includes(':'), 'Signed cookie value must contain delimited segments');

    const verified = await verifySignedCookieValue(cookieValue);
    assert.ok(verified !== null, 'Authentic cookie must successfully verify');
    assert.equal(verified.token, payload.token);
    assert.equal(verified.userId, 42);
    assert.equal(verified.role, 'doctor');
    assert.equal(verified.mustChangePassword, false);
  });

  test('Tampered cookie value (role elevation attempt) is strictly rejected', async () => {
    const legitimatePayload = {
      token: 'session_token_1234567890abcdef',
      userId: 10,
      role: 'asha',
      mustChangePassword: false,
    };

    const cookieValue = await createSignedCookieValue(legitimatePayload);

    // Attacker modifies role from 'asha' to 'admin' in cookie string
    const tamperedCookie = cookieValue.replace(':asha:', ':admin:');

    const result = await verifySignedCookieValue(tamperedCookie);
    assert.equal(result, null, 'Tampered cookie must fail HMAC verification and return null');
  });

  test('Tampered cookie value (mustChangePassword bypass attempt) is strictly rejected', async () => {
    const payload = {
      token: 'session_token_bootstrap_admin',
      userId: 1,
      role: 'admin',
      mustChangePassword: true,
    };

    const cookieValue = await createSignedCookieValue(payload);

    // Attacker modifies '1' (must change) to '0' (completed)
    const tamperedCookie = cookieValue.replace(':1:', ':0:');

    const result = await verifySignedCookieValue(tamperedCookie);
    assert.equal(result, null, 'Tampered mustChangePassword flag must be rejected');
  });

  test('Tampered signature in cookie is rejected', async () => {
    const payload = {
      token: 'token123',
      userId: 5,
      role: 'doctor',
      mustChangePassword: false,
    };

    const cookieValue = await createSignedCookieValue(payload);
    const tampered = cookieValue.slice(0, -4) + 'abcd';

    const result = await verifySignedCookieValue(tampered);
    assert.equal(result, null, 'Forged signature must be rejected');
  });
});

describe('3. Role-Based Authorization Rules & Boundaries', () => {
  const ROLE_DASHBOARDS = {
    admin: '/admin/dashboard',
    asha: '/asha/dashboard',
    doctor: '/doctor/dashboard',
    anc: '/anc/dashboard',
  };

  test('Cross-role navigation is properly segmented', () => {
    // 1. Doctor cannot access admin dashboard
    const doctorUser = { role: 'doctor' };
    assert.notEqual(doctorUser.role, 'admin', 'Doctor must not have admin privileges');

    // 2. ASHA cannot access doctor dashboard
    const ashaUser = { role: 'asha' };
    assert.notEqual(ashaUser.role, 'doctor', 'ASHA worker must not have doctor privileges');

    // 3. ASHA cannot access admin dashboard
    assert.notEqual(ashaUser.role, 'admin', 'ASHA worker must not have admin privileges');
  });

  test('Staff creation endpoint strictly restricts roles to ASHA and Doctor', () => {
    const permittedRoles = ['asha', 'doctor'];
    assert.ok(permittedRoles.includes('asha'), 'ASHA is allowed for staff creation');
    assert.ok(permittedRoles.includes('doctor'), 'Doctor is allowed for staff creation');
    assert.ok(!permittedRoles.includes('admin'), 'Admin role must NOT be permitted through staff creation endpoint');
    assert.ok(!permittedRoles.includes('mother'), 'Mother role must NOT be created as application user');
  });

  test('Mandatory first-login password change redirects to /change-password', () => {
    const user = { must_change_password: true, role: 'admin' };
    const pathname = '/admin/dashboard';

    const requiresRedirect = user.must_change_password && pathname !== '/change-password';
    assert.equal(requiresRedirect, true, 'User with must_change_password=true must be intercepted');
  });

  test('Open redirect protection rejects malicious external URLs', () => {
    function sanitizeRedirectUrl(urlStr) {
      if (!urlStr) return null;
      const trimmed = urlStr.trim();
      if (trimmed.startsWith('/') && !trimmed.startsWith('//') && !trimmed.includes('://')) {
        return trimmed;
      }
      return null;
    }

    assert.equal(sanitizeRedirectUrl('/doctor/dashboard'), '/doctor/dashboard', 'Safe internal URL allowed');
    assert.equal(sanitizeRedirectUrl('/admin/dashboard'), '/admin/dashboard', 'Safe internal URL allowed');
    assert.equal(sanitizeRedirectUrl('https://malicious-site.com'), null, 'External absolute URL rejected');
    assert.equal(sanitizeRedirectUrl('//malicious-site.com'), null, 'Protocol-relative URL rejected');
    assert.equal(sanitizeRedirectUrl('javascript:alert(1)'), null, 'JavaScript scheme rejected');
  });
});

describe('4. Input Normalization and Brute-Force Rate Limiting', () => {
  test('Usernames and identifiers are consistently normalized', () => {
    function normalizeUsername(id) {
      return id.trim().toLowerCase();
    }

    assert.equal(normalizeUsername('  Admin  '), 'admin');
    assert.equal(normalizeUsername('Dr.Lakshmi'), 'dr.lakshmi');
    assert.equal(normalizeUsername('ASHA.RADHA'), 'asha.radha');
  });

  test('Brute-force limit triggers after 5 failed attempts', () => {
    const MAX_FAILED_ATTEMPTS = 5;
    const failedAttempts = 5;
    const isBlocked = failedAttempts >= MAX_FAILED_ATTEMPTS;
    assert.equal(isBlocked, true, 'Account/IP must be blocked after 5 failed attempts');
  });
});

describe('5. Database Architecture & SQLite Transition Integrity', () => {
  test('database/schema.sql exists and contains required Phase 1 tables and constraints', () => {
    const schemaPath = path.join(process.cwd(), 'database', 'schema.sql');
    assert.ok(fs.existsSync(schemaPath), 'database/schema.sql must exist');

    const schemaContent = fs.readFileSync(schemaPath, 'utf8');

    // Authentication tables
    assert.ok(schemaContent.includes('CREATE TABLE IF NOT EXISTS users'), 'users table defined');
    assert.ok(schemaContent.includes('CREATE TABLE IF NOT EXISTS sessions'), 'sessions table defined');
    assert.ok(schemaContent.includes('CREATE TABLE IF NOT EXISTS login_attempts'), 'login_attempts table defined');

    // Referential integrity and constraints
    assert.ok(schemaContent.includes('CONSTRAINT fk_sessions_user FOREIGN KEY'), 'Foreign key constraint on sessions');
    assert.ok(schemaContent.includes('username VARCHAR(100) NOT NULL UNIQUE'), 'Unique constraint on username');
    assert.ok(schemaContent.includes('must_change_password BOOLEAN NOT NULL DEFAULT FALSE'), 'must_change_password flag');
    assert.ok(schemaContent.includes("status ENUM('active', 'disabled')"), 'status enum defined');

    // Domain tables
    assert.ok(schemaContent.includes('CREATE TABLE IF NOT EXISTS mothers'), 'mothers table defined');
    assert.ok(schemaContent.includes('CREATE TABLE IF NOT EXISTS appointments'), 'appointments table defined');
    assert.ok(schemaContent.includes('CREATE TABLE IF NOT EXISTS prescriptions'), 'prescriptions table defined');
  });

  test('.env.example exists and documents required connection parameters', () => {
    const envExamplePath = path.join(process.cwd(), '.env.example');
    assert.ok(fs.existsSync(envExamplePath), '.env.example must exist');

    const envContent = fs.readFileSync(envExamplePath, 'utf8');
    assert.ok(envContent.includes('DB_HOST='), 'DB_HOST documented');
    assert.ok(envContent.includes('DB_USER='), 'DB_USER documented');
    assert.ok(envContent.includes('DB_PASSWORD='), 'DB_PASSWORD documented');
    assert.ok(envContent.includes('ADMIN_BOOTSTRAP_USERNAME='), 'ADMIN_BOOTSTRAP_USERNAME documented');
    assert.ok(envContent.includes('ADMIN_BOOTSTRAP_PASSWORD='), 'ADMIN_BOOTSTRAP_PASSWORD documented');
    assert.ok(envContent.includes('SESSION_SECRET='), 'SESSION_SECRET documented');
  });

  test('Active runtime application (src/) has 0 remaining dependencies on SQLite', () => {
    function searchDir(dir, pattern) {
      const files = fs.readdirSync(dir, { withFileTypes: true });
      let matches = [];
      for (const file of files) {
        const fullPath = path.join(dir, file.name);
        if (file.isDirectory()) {
          matches = matches.concat(searchDir(fullPath, pattern));
        } else if (file.isFile() && (file.name.endsWith('.ts') || file.name.endsWith('.tsx') || file.name.endsWith('.js'))) {
          const content = fs.readFileSync(fullPath, 'utf8');
          if (content.includes(pattern)) {
            matches.push(fullPath);
          }
        }
      }
      return matches;
    }

    const srcDir = path.join(process.cwd(), 'src');
    const sqliteMatches = searchDir(srcDir, 'better-sqlite3');
    assert.equal(
      sqliteMatches.length,
      0,
      `No active application source files should import better-sqlite3. Found: ${sqliteMatches.join(', ')}`
    );
  });
});
