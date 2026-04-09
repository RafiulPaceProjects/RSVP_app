import admin from 'firebase-admin';
import crypto from 'node:crypto';
import { HttpsError } from 'firebase-functions/v2/https';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const CONTROL_CHARS_RE = /[\u0000-\u001f\u007f]/;
const RATE_LIMITS_COLLECTION = 'callable_rate_limits';

export const shouldEnforceAppCheck = process.env.NODE_ENV === 'production';
export const callableSecurityOptions = shouldEnforceAppCheck
  ? { enforceAppCheck: true, consumeAppCheckToken: true }
  : {};

export function normalizeName(name) {
  return String(name).toLowerCase().trim().replace(/\s+/g, ' ');
}

export function normalizeEmail(email) {
  return String(email).trim().toLowerCase();
}

export function validateName(name) {
  const trimmed = String(name).trim();
  if (trimmed.length < 2 || trimmed.length > 200) {
    throw new HttpsError('invalid-argument', 'INVALID_NAME');
  }
  return trimmed;
}

export function validateEmail(email) {
  const normalized = normalizeEmail(email);
  if (!EMAIL_RE.test(normalized) || normalized.length > 254) {
    throw new HttpsError('invalid-argument', 'INVALID_EMAIL');
  }
  return normalized;
}

export function requireVerifiedAuth(request) {
  const auth = request.auth;
  const email = normalizeEmail(auth?.token?.email ?? '');
  const emailVerified = auth?.token?.email_verified === true;

  if (!auth?.uid || !email || !emailVerified) {
    throw new HttpsError('unauthenticated', 'AUTH_REQUIRED');
  }

  return {
    uid: auth.uid,
    email,
  };
}

export function getCallerIp(request) {
  const forwardedFor = request.rawRequest?.headers?.['x-forwarded-for'];
  const firstForwardedIp = Array.isArray(forwardedFor)
    ? forwardedFor[0]
    : typeof forwardedFor === 'string'
      ? forwardedFor.split(',')[0]
      : '';
  const fallbackIp = request.rawRequest?.ip ?? '';
  const ip = String(firstForwardedIp || fallbackIp || 'unknown').trim();
  return ip || 'unknown';
}

export function rateLimitKey(scope, ip) {
  return crypto.createHash('sha256').update(`${scope}:${ip}`).digest('hex');
}

export async function enforceRateLimit(request, scope, limit, windowMs, firestore = admin.firestore(), now = Date.now) {
  const ip = getCallerIp(request);
  const windowStart = Math.floor(now() / windowMs) * windowMs;
  const docId = rateLimitKey(scope, ip);
  const ref = firestore.collection(RATE_LIMITS_COLLECTION).doc(docId);

  await firestore.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    const data = snap.exists ? snap.data() : null;
    const currentWindow = typeof data?.windowStart === 'number' ? data.windowStart : 0;
    const currentCount = typeof data?.count === 'number' ? data.count : 0;
    const nextCount = currentWindow === windowStart ? currentCount + 1 : 1;

    if (nextCount > limit) {
      throw new HttpsError('resource-exhausted', 'RATE_LIMITED');
    }

    tx.set(ref, {
      scope,
      windowStart,
      count: nextCount,
      lastSeenAt: admin.firestore.FieldValue.serverTimestamp(),
    });
  });
}

export function validateGuestId(guestId) {
  const normalized = String(guestId ?? '').trim();
  if (!normalized || normalized.length > 150 || CONTROL_CHARS_RE.test(normalized)) {
    throw new HttpsError('invalid-argument', 'INVALID_GUEST_ID');
  }
  return normalized;
}

export function validateSearchQuery(query) {
  const normalized = normalizeName(query);
  if (normalized.length < 3 || normalized.length > 100 || CONTROL_CHARS_RE.test(normalized)) {
    throw new HttpsError('invalid-argument', 'INVALID_QUERY');
  }
  return normalized;
}

export function buildIdempotencyKey(scope, ...parts) {
  return crypto.createHash('sha256').update([scope, ...parts].join(':')).digest('hex');
}
