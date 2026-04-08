import admin from 'firebase-admin';
import { onCall, HttpsError } from 'firebase-functions/v2/https';
import crypto from 'node:crypto';

if (!admin.apps.length) {
  admin.initializeApp();
}

const db = admin.firestore();

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const CONTROL_CHARS_RE = /[\u0000-\u001f\u007f]/;
const RATE_LIMITS_COLLECTION = 'callable_rate_limits';
const defaultNow = () => Date.now();

function normalizeName(name) {
  return String(name).toLowerCase().trim().replace(/\s+/g, ' ');
}

function normalizeEmail(email) {
  return String(email).trim().toLowerCase();
}

function validateName(name) {
  const trimmed = String(name).trim();
  if (trimmed.length < 2 || trimmed.length > 200) {
    throw new HttpsError('invalid-argument', 'INVALID_NAME');
  }
  return trimmed;
}

function validateEmail(email) {
  const normalized = normalizeEmail(email);
  if (!EMAIL_RE.test(normalized) || normalized.length > 254) {
    throw new HttpsError('invalid-argument', 'INVALID_EMAIL');
  }
  return normalized;
}

function getCallerIp(request) {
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

function rateLimitKey(scope, ip) {
  return crypto.createHash('sha256').update(`${scope}:${ip}`).digest('hex');
}

async function enforceRateLimit(request, scope, limit, windowMs, firestore = db, now = defaultNow) {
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

function validateGuestId(guestId) {
  const normalized = String(guestId ?? '').trim();
  if (!normalized || normalized.length > 150 || CONTROL_CHARS_RE.test(normalized)) {
    throw new HttpsError('invalid-argument', 'INVALID_GUEST_ID');
  }
  return normalized;
}

function validateSearchQuery(query) {
  const normalized = normalizeName(query);
  if (normalized.length < 3 || normalized.length > 100 || CONTROL_CHARS_RE.test(normalized)) {
    throw new HttpsError('invalid-argument', 'INVALID_QUERY');
  }
  return normalized;
}

export async function publicGuestSearchHandler(request, { firestore = db, now = defaultNow } = {}) {
  await enforceRateLimit(request, 'publicGuestSearch', 18, 2 * 60 * 1000, firestore, now);

  const normalizedQuery = validateSearchQuery(request.data?.query ?? '');
  if (normalizedQuery.length < 3) {
    throw new HttpsError('invalid-argument', 'QUERY_TOO_SHORT');
  }

  const end = `${normalizedQuery}\uf8ff`;
  const snapshot = await firestore
    .collection('guest_search_index')
    .where('status', '==', 'active')
    .where('normalizedName', '>=', normalizedQuery)
    .where('normalizedName', '<=', end)
    .limit(5)
    .get();

  return {
    results: snapshot.docs.map((doc) => ({
      id: doc.id,
      fullName: doc.get('fullName'),
      maskedEmail: doc.get('maskedEmail'),
    })),
  };
}

export async function publicGuestVerificationSummaryHandler(request, { firestore = db, now = defaultNow } = {}) {
  await enforceRateLimit(request, 'publicGuestVerificationSummary', 30, 2 * 60 * 1000, firestore, now);

  const guestId = validateGuestId(request.data?.guestId ?? '');

  const snapshot = await firestore.collection('guest_search_index').doc(guestId).get();
  if (!snapshot.exists || snapshot.get('status') !== 'active') {
    return { guest: null };
  }

  return {
    guest: {
      id: snapshot.id,
      fullName: snapshot.get('fullName'),
      maskedEmail: snapshot.get('maskedEmail'),
    },
  };
}

export async function verifyGuestInvitationEmailHandler(request, { firestore = db, now = defaultNow } = {}) {
  await enforceRateLimit(request, 'verifyGuestInvitationEmail', 30, 2 * 60 * 1000, firestore, now);

  const guestId = validateGuestId(request.data?.guestId ?? '');
  const email = validateEmail(request.data?.email ?? '');

  const snapshot = await firestore.collection('guests').doc(guestId).get();
  if (!snapshot.exists || snapshot.get('status') !== 'active') {
    return { matches: false };
  }

  return {
    matches: normalizeEmail(snapshot.get('email') ?? '') === email,
  };
}

export async function submitUnknownSignupRequestHandler(request, { firestore = db, now = defaultNow } = {}) {
  await enforceRateLimit(request, 'submitUnknownSignupRequest', 5, 10 * 60 * 1000, firestore, now);

  const fullName = validateName(request.data?.fullName ?? '');
  const email = validateEmail(request.data?.email ?? '');

  await firestore.collection('unknown_signup_requests').add({
    fullName,
    email,
    status: 'pending',
    createdAt: admin.firestore.FieldValue.serverTimestamp(),
  });

  return { ok: true };
}

export const publicGuestSearch = onCall((request) => publicGuestSearchHandler(request));

export const publicGuestVerificationSummary = onCall((request) =>
  publicGuestVerificationSummaryHandler(request)
);

export const verifyGuestInvitationEmail = onCall((request) =>
  verifyGuestInvitationEmailHandler(request)
);

export const submitUnknownSignupRequest = onCall((request) =>
  submitUnknownSignupRequestHandler(request)
);
