import test from 'node:test';
import assert from 'node:assert/strict';
import {
  assertFails,
  assertSucceeds,
} from '@firebase/rules-unit-testing';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  serverTimestamp,
} from 'firebase/firestore';
import { createRulesTestEnvironment } from './firebase-test-utils.mjs';

const testEnv = await createRulesTestEnvironment();

async function seedBaseData() {
  await testEnv.clearFirestore();

  await testEnv.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();

    await setDoc(doc(db, 'guests', 'guest-1'), {
      fullName: 'Jane Smith',
      normalizedName: 'jane smith',
      email: 'jane@example.com',
      maskedEmail: 'j***@example.com',
      status: 'active',
      rsvpStatus: 'pending',
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
    });

    await setDoc(doc(db, 'guests', 'guest-2'), {
      fullName: 'John Doe',
      normalizedName: 'john doe',
      email: 'john@example.com',
      maskedEmail: 'j***@example.com',
      status: 'active',
      rsvpStatus: 'pending',
      createdAt: '2026-01-02T00:00:00.000Z',
      updatedAt: '2026-01-02T00:00:00.000Z',
    });

    await setDoc(doc(db, 'guest_search_index', 'guest-1'), {
      fullName: 'Jane Smith',
      normalizedName: 'jane smith',
      maskedEmail: 'j***@example.com',
      emailHash: 'hash-1',
      status: 'active',
    });

    await setDoc(doc(db, 'admin_users', 'admin-1'), {
      email: 'admin@example.com',
      normalizedEmail: 'admin@example.com',
      role: 'admin',
      isActive: true,
      createdAt: '2026-01-01T00:00:00.000Z',
    });
  });
}

test.beforeEach(async () => {
  await seedBaseData();
});

test.after(async () => {
  await testEnv.cleanup();
});

test('public users cannot read guest_search_index documents directly', async () => {
  const db = testEnv.unauthenticatedContext().firestore();

  await assertFails(getDoc(doc(db, 'guest_search_index', 'guest-1')));
});

test('public users cannot read raw guest records', async () => {
  const db = testEnv.unauthenticatedContext().firestore();

  await assertFails(getDoc(doc(db, 'guests', 'guest-1')));
});

test('public users cannot enumerate the guest list', async () => {
  const db = testEnv.unauthenticatedContext().firestore();

  await assertFails(getDocs(collection(db, 'guests')));
});

test('matching verified guest can read their own guest record', async () => {
  const db = testEnv.authenticatedContext('guest-1', {
    email: 'jane@example.com',
    email_verified: true,
  }).firestore();

  const snap = await assertSucceeds(getDoc(doc(db, 'guests', 'guest-1')));
  assert.equal(snap.data()?.email, 'jane@example.com');
});

test('verified guest cannot read another guest record', async () => {
  const db = testEnv.authenticatedContext('guest-1', {
    email: 'jane@example.com',
    email_verified: true,
  }).firestore();

  await assertFails(getDoc(doc(db, 'guests', 'guest-2')));
});

test('admin can read protected guest data', async () => {
  const db = testEnv.authenticatedContext('admin-1', {
    email: 'admin@example.com',
    email_verified: true,
  }).firestore();

  const snap = await assertSucceeds(getDoc(doc(db, 'guests', 'guest-1')));
  assert.equal(snap.data()?.email, 'jane@example.com');
});

test('non-admin users cannot read admin-only collections', async () => {
  const db = testEnv.authenticatedContext('guest-1', {
    email: 'jane@example.com',
    email_verified: true,
  }).firestore();

  await assertFails(getDoc(doc(db, 'admin_users', 'admin-1')));
  await assertFails(getDoc(doc(db, 'unknown_signup_requests', 'request-1')));
  await assertFails(getDoc(doc(db, 'rsvps', 'guest-1')));
  await assertFails(getDoc(doc(db, 'dashboard_metrics', 'current')));
  await assertFails(getDoc(doc(db, 'review_cases', 'case-1')));
  await assertFails(getDoc(doc(db, 'audit_logs', 'audit-1')));
  await assertFails(getDoc(doc(db, 'outbox_events', 'event-1')));
  await assertFails(getDoc(doc(db, 'email_delivery_logs', 'log-1')));
  await assertFails(getDoc(doc(db, 'idempotency_keys', 'key-1')));
  await assertFails(getDoc(doc(db, 'import_jobs', 'job-1')));
});

test('guest cannot write RSVP records directly', async () => {
  const db = testEnv.authenticatedContext('guest-1', {
    email: 'jane@example.com',
    email_verified: true,
  }).firestore();

  await assertFails(
    setDoc(doc(db, 'rsvps', 'guest-1'), {
      guestId: 'guest-1',
      fullName: 'Jane Smith',
      email: 'jane@example.com',
      response: 'yes',
      submittedAt: serverTimestamp(),
    })
  );
});

test('guest cannot update their own guest RSVP status directly', async () => {
  const db = testEnv.authenticatedContext('guest-1', {
    email: 'jane@example.com',
    email_verified: true,
  }).firestore();

  await assertFails(
    setDoc(doc(db, 'guests', 'guest-1'), {
      fullName: 'Jane Smith',
      normalizedName: 'jane smith',
      email: 'jane@example.com',
      maskedEmail: 'j***@example.com',
      status: 'active',
      rsvpStatus: 'yes',
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: serverTimestamp(),
    })
  );
});

test('email change requests require the verified requested email', async () => {
  const db = testEnv.authenticatedContext('guest-1', {
    email: 'jane.new@example.com',
    email_verified: true,
  }).firestore();

  await assertSucceeds(
    setDoc(doc(db, 'email_change_requests', 'guest-1__hash'), {
      guestId: 'guest-1',
      fullName: 'Jane Smith',
      requestedEmail: 'jane.new@example.com',
      status: 'pending',
      createdAt: serverTimestamp(),
    })
  );
});

test('email change requests fail when the provided full name does not match the guest record', async () => {
  const db = testEnv.authenticatedContext('guest-1', {
    email: 'jane.new@example.com',
    email_verified: true,
  }).firestore();

  await assertFails(
    setDoc(doc(db, 'email_change_requests', 'guest-1__wrong-name'), {
      guestId: 'guest-1',
      fullName: 'Wrong Name',
      requestedEmail: 'jane.new@example.com',
      status: 'pending',
      createdAt: serverTimestamp(),
    })
  );
});

test('email change requests fail when the requested email is unchanged from the current guest email', async () => {
  const db = testEnv.authenticatedContext('guest-1', {
    email: 'jane@example.com',
    email_verified: true,
  }).firestore();

  await assertFails(
    setDoc(doc(db, 'email_change_requests', 'guest-1__same-email'), {
      guestId: 'guest-1',
      fullName: 'Jane Smith',
      requestedEmail: 'jane@example.com',
      status: 'pending',
      createdAt: serverTimestamp(),
    })
  );
});

test('email change requests fail when the authenticated email does not match the requested email', async () => {
  const db = testEnv.authenticatedContext('guest-1', {
    email: 'wrong@example.com',
    email_verified: true,
  }).firestore();

  await assertFails(
    setDoc(doc(db, 'email_change_requests', 'guest-1__bad'), {
      guestId: 'guest-1',
      fullName: 'Jane Smith',
      requestedEmail: 'jane.new@example.com',
      status: 'pending',
      createdAt: serverTimestamp(),
    })
  );
});
