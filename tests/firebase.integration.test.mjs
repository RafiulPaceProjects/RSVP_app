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
  getDocs,
  setDoc,
} from 'firebase/firestore';
import { getFirestoreEmulatorConfig } from './firebase-test-utils.mjs';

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

  let snapshot;
  await testEnv.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();
    snapshot = await getDocs(collection(db, 'unknown_signup_requests'));
  });

  assert.equal(snapshot.size, 1);
  assert.equal(snapshot.docs[0].data().fullName, 'Jamie Guest');
  assert.equal(snapshot.docs[0].data().status, 'pending');
});
