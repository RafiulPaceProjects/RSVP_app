import admin from 'firebase-admin';
import { HttpsError } from 'firebase-functions/v2/https';
import {
  buildIdempotencyKey,
  enforceRateLimit,
  normalizeEmail,
  validateEmail,
  validateGuestId,
  validateName,
  requireVerifiedAuth,
} from './shared.js';

if (!admin.apps.length) {
  admin.initializeApp();
}

const db = admin.firestore();

export async function verifyGuestInvitationEmailHandler(
  request,
  { firestore = db, now = Date.now } = {}
) {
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

export async function submitUnknownSignupRequestHandler(
  request,
  { firestore = db, now = Date.now } = {}
) {
  await enforceRateLimit(request, 'submitUnknownSignupRequest', 5, 10 * 60 * 1000, firestore, now);

  const fullName = validateName(request.data?.fullName ?? '');
  const email = validateEmail(request.data?.email ?? '');
  const idempotencyKey = buildIdempotencyKey('unknown-signup', fullName, email);
  const idempotencyRef = firestore.collection('idempotency_keys').doc(idempotencyKey);
  const requestRef = firestore.collection('unknown_signup_requests').doc(idempotencyKey);
  const payloadHash = buildIdempotencyKey('unknown-signup-payload', fullName, email);

  await firestore.runTransaction(async (tx) => {
    const keySnap = await tx.get(idempotencyRef);
    if (keySnap.exists && keySnap.get('status') === 'completed') {
      return;
    }

    tx.set(idempotencyRef, {
      scope: 'unknown-signup',
      payloadHash,
      status: 'pending',
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
    });

    tx.set(requestRef, {
      fullName,
      email,
      status: 'pending',
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
    });

    tx.update(idempotencyRef, {
      status: 'completed',
      completedAt: admin.firestore.FieldValue.serverTimestamp(),
    });
  });

  return { ok: true };
}

export async function submitGuestRsvpHandler(request, { firestore = db, now = Date.now } = {}) {
  await enforceRateLimit(request, 'submitGuestRsvp', 12, 10 * 60 * 1000, firestore, now);

  const { email, uid } = requireVerifiedAuth(request);
  const guestId = validateGuestId(request.data?.guestId ?? '');
  const response = request.data?.response;
  if (response !== 'yes' && response !== 'no') {
    throw new HttpsError('invalid-argument', 'INVALID_RESPONSE');
  }

  const idempotencyKey = buildIdempotencyKey('guest-rsvp', uid, email, guestId, response);
  const idempotencyRef = firestore.collection('idempotency_keys').doc(idempotencyKey);

  const result = await firestore.runTransaction(async (tx) => {
    const guestRef = firestore.collection('guests').doc(guestId);
    const rsvpRef = firestore.collection('rsvps').doc(guestId);

    const [guestSnap, rsvpSnap, keySnap] = await Promise.all([tx.get(guestRef), tx.get(rsvpRef), tx.get(idempotencyRef)]);

    if (keySnap.exists && keySnap.get('status') === 'completed') {
      return { ok: true, alreadyRecorded: true };
    }

    if (!guestSnap.exists || guestSnap.get('status') !== 'active') {
      throw new HttpsError('not-found', 'GUEST_NOT_FOUND');
    }

    const guestEmail = normalizeEmail(guestSnap.get('email') ?? '');
    if (guestEmail !== email) {
      throw new HttpsError('permission-denied', 'EMAIL_MISMATCH');
    }

    const guestFullName = String(guestSnap.get('fullName') ?? '').trim();
    const currentGuestStatus = guestSnap.get('rsvpStatus');
    const existingResponse = rsvpSnap.exists ? rsvpSnap.get('response') : null;

    if ((existingResponse === 'yes' || existingResponse === 'no') && existingResponse !== response) {
      throw new HttpsError('failed-precondition', 'RSVP_ALREADY_RECORDED');
    }

    if ((currentGuestStatus === 'yes' || currentGuestStatus === 'no') && currentGuestStatus !== response) {
      throw new HttpsError('failed-precondition', 'RSVP_ALREADY_RECORDED');
    }

    tx.set(idempotencyRef, {
      scope: 'guest-rsvp',
      payloadHash: buildIdempotencyKey('guest-rsvp-payload', uid, email, guestId, response),
      status: 'pending',
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
    });

    if (existingResponse === response && currentGuestStatus === response) {
      tx.update(idempotencyRef, {
        status: 'completed',
        completedAt: admin.firestore.FieldValue.serverTimestamp(),
      });
      return { ok: true, alreadyRecorded: true };
    }

    tx.set(rsvpRef, {
      guestId,
      fullName: guestFullName,
      email,
      response,
      submittedAt: admin.firestore.FieldValue.serverTimestamp(),
    });

    tx.update(guestRef, {
      rsvpStatus: response,
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    });

    tx.update(idempotencyRef, {
      status: 'completed',
      completedAt: admin.firestore.FieldValue.serverTimestamp(),
    });

    return { ok: true };
  });

  return result ?? { ok: true };
}
