import test from 'node:test';
import assert from 'node:assert/strict';
import { initializeApp, deleteApp } from 'firebase/app';
import { getFunctions, connectFunctionsEmulator, httpsCallable } from 'firebase/functions';
import {
  initializeTestEnvironment,
} from '@firebase/rules-unit-testing';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
} from 'firebase/firestore';
import { getFirestoreEmulatorConfig } from './firebase-test-utils.mjs';
import { submitGuestRsvpHandler } from '../functions/src/index.js';

const projectId = 'demo-tinds-rsvp';
const { host: firestoreHost, port: firestorePort } = getFirestoreEmulatorConfig();

const testEnv = await initializeTestEnvironment({
  projectId,
  firestore: {
    host: firestoreHost,
    port: firestorePort,
  },
});

const app = initializeApp({
  apiKey: 'demo-api-key',
  authDomain: 'demo-tinds-rsvp.firebaseapp.com',
  projectId,
  appId: '1:1234567890:web:abcdef',
}, 'functions-integration-tests');

const functions = getFunctions(app, 'us-central1');
connectFunctionsEmulator(functions, '127.0.0.1', 5001);

const publicGuestSearch = httpsCallable(functions, 'publicGuestSearch');
const publicGuestVerificationSummary = httpsCallable(functions, 'publicGuestVerificationSummary');
const verifyGuestInvitationEmail = httpsCallable(functions, 'verifyGuestInvitationEmail');
const submitUnknownSignupRequest = httpsCallable(functions, 'submitUnknownSignupRequest');
const submitGuestRsvp = httpsCallable(functions, 'submitGuestRsvp');

function createRsvpRequest({
  guestId = 'guest-1',
  email = 'jane@example.com',
  response = 'yes',
  emailVerified = true,
} = {}) {
  return {
    auth: {
      uid: guestId,
      token: {
        email,
        email_verified: emailVerified,
      },
    },
    data: {
      guestId,
      response,
    },
    rawRequest: {
      headers: {},
      ip: '127.0.0.1',
    },
  };
}

async function seedFunctionData() {
  await testEnv.clearFirestore();

  await testEnv.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();

    const guestDocs = [
      ['guest-1', 'Jane Smith', 'jane@example.com', 'active'],
      ['guest-2', 'Janet Doe', 'janet@example.com', 'active'],
      ['guest-3', 'Janice Ray', 'janice@example.com', 'active'],
      ['guest-4', 'Janelle Fox', 'janelle@example.com', 'active'],
      ['guest-5', 'Jan Brady', 'janbrady@example.com', 'active'],
      ['guest-6', 'January Lane', 'january@example.com', 'active'],
      ['guest-removed', 'Jan Removed', 'removed@example.com', 'removed'],
    ];

    for (const [id, fullName, email, status] of guestDocs) {
      const normalizedName = fullName.toLowerCase();
      const maskedEmail = `${email[0]}***@example.com`;

      await setDoc(doc(db, 'guests', id), {
        fullName,
        normalizedName,
        email,
        maskedEmail,
        status,
        rsvpStatus: 'pending',
        createdAt: '2026-01-01T00:00:00.000Z',
        updatedAt: '2026-01-01T00:00:00.000Z',
      });

      await setDoc(doc(db, 'guest_search_index', id), {
        fullName,
        normalizedName,
        maskedEmail,
        emailHash: `hash-${id}`,
        status,
      });
    }
  });
}

test.beforeEach(async () => {
  await seedFunctionData();
});

test.after(async () => {
  await deleteApp(app);
  await testEnv.cleanup();
});

test('publicGuestSearch returns only public-safe fields and limits matches', async () => {
  const result = await publicGuestSearch({ query: 'jan' });
  const rows = result.data.results;

  assert.ok(Array.isArray(rows));
  assert.equal(rows.length, 5);
  assert.deepEqual(Object.keys(rows[0]).sort(), ['fullName', 'id', 'maskedEmail']);
  assert.ok(rows.every((row) => typeof row.maskedEmail === 'string'));
  assert.ok(rows.every((row) => !('email' in row)));
});

test('publicGuestVerificationSummary returns active guests and hides removed guests', async () => {
  const active = await publicGuestVerificationSummary({ guestId: 'guest-1' });
  const removed = await publicGuestVerificationSummary({ guestId: 'guest-removed' });

  assert.equal(active.data.guest?.id, 'guest-1');
  assert.equal(active.data.guest?.fullName, 'Jane Smith');
  assert.equal(removed.data.guest, null);
});

test('verifyGuestInvitationEmail matches only the real invitation email', async () => {
  const match = await verifyGuestInvitationEmail({
    guestId: 'guest-1',
    email: 'jane@example.com',
  });
  const mismatch = await verifyGuestInvitationEmail({
    guestId: 'guest-1',
    email: 'wrong@example.com',
  });

  assert.equal(match.data.matches, true);
  assert.equal(mismatch.data.matches, false);
});

test('submitUnknownSignupRequest writes a pending review request', async () => {
  await submitUnknownSignupRequest({
    fullName: 'Jamie Guest',
    email: 'jamie@example.com',
  });
  await submitUnknownSignupRequest({
    fullName: 'Jamie Guest',
    email: 'jamie@example.com',
  });

  let snapshot;
  let idempotencySnapshot;
  await testEnv.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();
    snapshot = await getDocs(collection(db, 'unknown_signup_requests'));
    idempotencySnapshot = await getDocs(collection(db, 'idempotency_keys'));
  });

  assert.equal(snapshot.size, 1);
  assert.equal(snapshot.docs[0].data().fullName, 'Jamie Guest');
  assert.equal(snapshot.docs[0].data().status, 'pending');
  assert.equal(idempotencySnapshot.size, 1);
});

test('submitGuestRsvp requires auth when called publicly', async () => {
  await assert.rejects(
    () =>
      submitGuestRsvp({
        guestId: 'guest-1',
        response: 'yes',
      }),
    /AUTH_REQUIRED|unauthenticated/i
  );
});

test('submitGuestRsvp writes the RSVP and guest status for the verified guest', async () => {
  const request = createRsvpRequest();

  await submitGuestRsvpHandler(request);
  await submitGuestRsvpHandler(request);

  let guestSnapshot;
  let rsvpSnapshot;
  await testEnv.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();
    guestSnapshot = await getDoc(doc(db, 'guests', 'guest-1'));
    rsvpSnapshot = await getDoc(doc(db, 'rsvps', 'guest-1'));
  });

  assert.equal(guestSnapshot.exists(), true);
  assert.equal(guestSnapshot.data().rsvpStatus, 'yes');
  assert.equal(rsvpSnapshot.exists(), true);
  assert.equal(rsvpSnapshot.data().guestId, 'guest-1');
  assert.equal(rsvpSnapshot.data().email, 'jane@example.com');
  assert.equal(rsvpSnapshot.data().response, 'yes');
});

test('submitGuestRsvp rejects a verified user whose email does not match the guest record', async () => {
  await assert.rejects(
    () =>
      submitGuestRsvpHandler(
        createRsvpRequest({
          email: 'wrong@example.com',
        })
      ),
    /EMAIL_MISMATCH/i
  );
});

test('submitGuestRsvp rejects a conflicting second response after one is already recorded', async () => {
  await submitGuestRsvpHandler(createRsvpRequest({ response: 'yes' }));

  await assert.rejects(
    () =>
      submitGuestRsvpHandler(
        createRsvpRequest({
          response: 'no',
        })
      ),
    /RSVP_ALREADY_RECORDED/i
  );
});

test('submitGuestRsvp rejects removed guests', async () => {
  await assert.rejects(
    () =>
      submitGuestRsvpHandler(
        createRsvpRequest({
          guestId: 'guest-removed',
          email: 'removed@example.com',
        })
      ),
    /GUEST_NOT_FOUND/i
  );
});
