import {
  collection,
  doc,
  getDocs,
  getDoc,
  setDoc,
  query,
  orderBy,
  where,
  serverTimestamp,
  getCountFromServer,
  writeBatch,
  runTransaction,
} from 'firebase/firestore';
import { auth, db } from './config';
import { getAdminAccess } from './auth';
import { hashEmailForLookup, maskEmail, normalizeEmail } from './email';
import type {
  Guest,
  RSVP,
  UnknownSignupRequest,
  EmailChangeRequest,
  StoredEmailChangeRequest,
  DashboardMetrics,
} from '@/types/firebase';
import { getBrowserTestOverrides } from '@/lib/test-overrides';

type FirestoreTimestampLike = {
  toDate: () => Date;
};

type ReviewableStatus = 'pending' | 'approved' | 'denied';

function normalizeName(name: string): string {
  return name.toLowerCase().trim().replace(/\s+/g, ' ');
}

function assertPendingStatus(status: unknown, entityName: string): asserts status is 'pending' {
  if (status === 'pending') {
    return;
  }

  if (status === 'approved' || status === 'denied') {
    throw new Error(`${entityName} has already been reviewed.`);
  }

  throw new Error(`${entityName} is in an invalid state.`);
}

async function findActiveGuestByEmail(email: string): Promise<Guest | null> {
  const normalizedEmail = normalizeEmail(email);
  const snap = await getDocs(
    query(
      collection(db, 'guests'),
      where('email', '==', normalizedEmail),
      where('status', '==', 'active')
    )
  );

  const first = snap.docs[0];
  return first ? ({ id: first.id, ...first.data() } as Guest) : null;
}

// ─── Dashboard ────────────────────────────────────────────────────────────────

export interface DashboardStats {
  totalGuests: number;
  totalRSVPs: number;
  yesCount: number;
  noCount: number;
  pendingUnknownSignups: number;
  pendingEmailChanges: number;
}

let cachedAdminAccess: { allowed: boolean; timestamp: number } | null = null;
const CACHE_TTL = 1000 * 60 * 5; // 5 minutes

async function assertAdminFirestoreAccess(): Promise<void> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('You must be signed in as an admin to use the admin panel.');
  }

  // Simple in-memory cache to reduce redundant getDoc calls within a session
  if (cachedAdminAccess && (Date.now() - cachedAdminAccess.timestamp < CACHE_TTL) && cachedAdminAccess.allowed) {
    return;
  }

  const access = await getAdminAccess(user);
  if (!access.allowed) {
    cachedAdminAccess = { allowed: false, timestamp: Date.now() };
    throw new Error('This account is signed in, but it is not authorized for admin Firestore operations.');
  }

  cachedAdminAccess = { allowed: true, timestamp: Date.now() };
}

export async function getDashboardStats(): Promise<DashboardStats> {
  const testOverrides = getBrowserTestOverrides();
  if (testOverrides?.getDashboardStats) {
    return testOverrides.getDashboardStats();
  }

  await assertAdminFirestoreAccess();

  const metricsSnap = await getDoc(doc(db, 'dashboard_metrics', 'current'));
  if (metricsSnap.exists()) {
    const metrics = metricsSnap.data() as Partial<DashboardMetrics>;
    if (
      typeof metrics.totalGuests === 'number'
      && typeof metrics.totalRSVPs === 'number'
      && typeof metrics.yesCount === 'number'
      && typeof metrics.noCount === 'number'
      && typeof metrics.pendingUnknownSignups === 'number'
      && typeof metrics.pendingEmailChanges === 'number'
    ) {
      return {
        totalGuests: metrics.totalGuests,
        totalRSVPs: metrics.totalRSVPs,
        yesCount: metrics.yesCount,
        noCount: metrics.noCount,
        pendingUnknownSignups: metrics.pendingUnknownSignups,
        pendingEmailChanges: metrics.pendingEmailChanges,
      };
    }
  }

  // Use getCountFromServer for efficient scaling and lower read costs
  const [guests, yesRsvps, noRsvps, unknownReqs, emailReqs] = await Promise.all([
    getCountFromServer(query(collection(db, 'guests'), where('status', '==', 'active'))),
    getCountFromServer(query(collection(db, 'rsvps'), where('response', '==', 'yes'))),
    getCountFromServer(query(collection(db, 'rsvps'), where('response', '==', 'no'))),
    getCountFromServer(query(collection(db, 'unknown_signup_requests'), where('status', '==', 'pending'))),
    getCountFromServer(query(collection(db, 'email_change_requests'), where('status', '==', 'pending'))),
  ]);

  const yesCount = yesRsvps.data().count;
  const noCount = noRsvps.data().count;

  return {
    totalGuests: guests.data().count,
    totalRSVPs: yesCount + noCount,
    yesCount,
    noCount,
    pendingUnknownSignups: unknownReqs.data().count,
    pendingEmailChanges: emailReqs.data().count,
  };
}

// ─── Guests ───────────────────────────────────────────────────────────────────

export async function listAllGuests(): Promise<Guest[]> {
  const testOverrides = getBrowserTestOverrides();
  if (testOverrides?.listAllGuests) {
    return testOverrides.listAllGuests();
  }

  await assertAdminFirestoreAccess();
  // Note: For production with >500 guests, pagination should be added here.
  const snap = await getDocs(query(collection(db, 'guests'), orderBy('fullName')));
  return snap.docs.map((d) => ({ id: d.id, ...d.data() } as Guest));
}

export async function addGuest(fullName: string, email: string): Promise<string> {
  const testOverrides = getBrowserTestOverrides();
  if (testOverrides?.addGuest) {
    return testOverrides.addGuest(fullName, email);
  }

  await assertAdminFirestoreAccess();
  const normalizedEmail = normalizeEmail(email);
  const trimmedName = fullName.trim();
  const normalizedName = normalizeName(trimmedName);
  const masked = maskEmail(normalizedEmail);
  const emailHash = await hashEmailForLookup(normalizedEmail);

  const batch = writeBatch(db);
  const guestRef = doc(collection(db, 'guests'));
  
  batch.set(guestRef, {
    fullName: trimmedName,
    normalizedName,
    email: normalizedEmail,
    maskedEmail: masked,
    status: 'active',
    rsvpStatus: 'pending',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  // Atomic update to search index
  const indexRef = doc(db, 'guest_search_index', guestRef.id);
  batch.set(indexRef, {
    fullName: trimmedName,
    normalizedName,
    maskedEmail: masked,
    emailHash,
    status: 'active',
  });

  await batch.commit();
  return guestRef.id;
}

export async function removeGuest(id: string): Promise<void> {
  const testOverrides = getBrowserTestOverrides();
  if (testOverrides?.removeGuest) {
    return testOverrides.removeGuest(id);
  }

  await assertAdminFirestoreAccess();
  const guestRef = doc(db, 'guests', id);
  const guestSnap = await getDoc(guestRef);
  if (!guestSnap.exists()) return;

  const batch = writeBatch(db);

  batch.update(guestRef, {
    status: 'removed',
    updatedAt: serverTimestamp(),
  });

  // Atomic update to search index
  const indexRef = doc(db, 'guest_search_index', id);
  batch.update(indexRef, {
    status: 'removed',
  });

  await batch.commit();
}

// ─── RSVPs ────────────────────────────────────────────────────────────────────

export async function listAllRSVPs(): Promise<RSVP[]> {
  const testOverrides = getBrowserTestOverrides();
  if (testOverrides?.listAllRSVPs) {
    return testOverrides.listAllRSVPs();
  }

  await assertAdminFirestoreAccess();
  const snap = await getDocs(query(collection(db, 'rsvps'), orderBy('submittedAt', 'desc')));
  return snap.docs.map((d) => ({ id: d.id, ...d.data() } as RSVP));
}

// ─── Unknown signup requests ──────────────────────────────────────────────────

export async function listUnknownSignupRequests(): Promise<UnknownSignupRequest[]> {
  const testOverrides = getBrowserTestOverrides();
  if (testOverrides?.listUnknownSignupRequests) {
    return testOverrides.listUnknownSignupRequests();
  }

  await assertAdminFirestoreAccess();
  const snap = await getDocs(query(collection(db, 'unknown_signup_requests'), orderBy('createdAt', 'desc')));
  return snap.docs.map((d) => ({ id: d.id, ...d.data() } as UnknownSignupRequest));
}

export async function approveUnknownSignup(requestId: string, adminUid: string): Promise<void> {
  const testOverrides = getBrowserTestOverrides();
  if (testOverrides?.approveUnknownSignup) {
    return testOverrides.approveUnknownSignup(requestId, adminUid);
  }

  await assertAdminFirestoreAccess();
  const requestSnap = await getDoc(doc(db, 'unknown_signup_requests', requestId));
  if (!requestSnap.exists()) {
    throw new Error('Request not found');
  }

  const request = { id: requestSnap.id, ...requestSnap.data() } as UnknownSignupRequest;
  const existingGuest = await findActiveGuestByEmail(request.email);
  if (existingGuest) {
    throw new Error('An active guest already exists for this email.');
  }

  await runTransaction(db, async (transaction) => {
    const requestRef = doc(db, 'unknown_signup_requests', requestId);
    const reqSnap = await transaction.get(requestRef);
    if (!reqSnap.exists()) {
      throw new Error('Request not found');
    }

    const request = { id: reqSnap.id, ...reqSnap.data() } as UnknownSignupRequest;
    assertPendingStatus(request.status, 'Unknown signup request');

    const fullName = request.fullName.trim();
    const email = normalizeEmail(request.email);
    const normalizedName = normalizeName(fullName);
    const maskedEmail = maskEmail(email);
    const emailHash = await hashEmailForLookup(email);
    const guestRef = doc(collection(db, 'guests'));

    transaction.set(guestRef, {
      fullName,
      normalizedName,
      email,
      maskedEmail,
      status: 'active',
      rsvpStatus: 'pending',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    transaction.set(doc(db, 'guest_search_index', guestRef.id), {
      fullName,
      normalizedName,
      maskedEmail,
      emailHash,
      status: 'active',
    });

    transaction.update(requestRef, {
      status: 'approved',
      reviewedAt: serverTimestamp(),
      reviewedBy: adminUid,
    });
  });
}

export async function denyRequest(
  collectionName: 'unknown_signup_requests' | 'email_change_requests',
  requestId: string,
  adminUid: string
): Promise<void> {
  const testOverrides = getBrowserTestOverrides();
  if (testOverrides?.denyRequest) {
    return testOverrides.denyRequest(collectionName, requestId, adminUid);
  }

  await assertAdminFirestoreAccess();
  await runTransaction(db, async (transaction) => {
    const requestRef = doc(db, collectionName, requestId);
    const requestSnap = await transaction.get(requestRef);
    if (!requestSnap.exists()) {
      throw new Error('Request not found');
    }

    const status = requestSnap.data().status as ReviewableStatus | undefined;
    assertPendingStatus(status, 'Request');

    transaction.update(requestRef, {
      status: 'denied',
      reviewedAt: serverTimestamp(),
      reviewedBy: adminUid,
    });
  });
}

// ─── Email change requests ────────────────────────────────────────────────────

export async function listEmailChangeRequests(): Promise<EmailChangeRequest[]> {
  const testOverrides = getBrowserTestOverrides();
  if (testOverrides?.listEmailChangeRequests) {
    return testOverrides.listEmailChangeRequests();
  }

  await assertAdminFirestoreAccess();
  const snap = await getDocs(query(collection(db, 'email_change_requests'), orderBy('createdAt', 'desc')));
  const requests = await Promise.all(
    snap.docs.map(async (d) => {
      const request = { id: d.id, ...d.data() } as StoredEmailChangeRequest;
      const guestSnap = await getDoc(doc(db, 'guests', request.guestId));
      const currentEmail = guestSnap.exists() ? (guestSnap.data().email as string) : undefined;

      return {
        ...request,
        currentEmail,
      } as EmailChangeRequest;
    })
  );

  return requests;
}

export async function approveEmailChange(requestId: string, adminUid: string): Promise<void> {
  const testOverrides = getBrowserTestOverrides();
  if (testOverrides?.approveEmailChange) {
    return testOverrides.approveEmailChange(requestId, adminUid);
  }

  await assertAdminFirestoreAccess();
  const requestSnap = await getDoc(doc(db, 'email_change_requests', requestId));
  if (!requestSnap.exists()) {
    throw new Error('Request not found');
  }

  const existingRequest = { id: requestSnap.id, ...requestSnap.data() } as StoredEmailChangeRequest;
  const conflictingGuest = await findActiveGuestByEmail(existingRequest.requestedEmail);
  if (conflictingGuest && conflictingGuest.id !== existingRequest.guestId) {
    throw new Error('Another active guest already uses that email.');
  }

  await runTransaction(db, async (transaction) => {
    const requestRef = doc(db, 'email_change_requests', requestId);
    const reqSnap = await transaction.get(requestRef);
    if (!reqSnap.exists()) {
      throw new Error('Request not found');
    }

    const request = { id: reqSnap.id, ...reqSnap.data() } as StoredEmailChangeRequest;
    assertPendingStatus(request.status, 'Email change request');

    const { guestId } = request;
    const requestedEmail = normalizeEmail(request.requestedEmail);
    const guestRef = doc(db, 'guests', guestId);
    const guestSnap = await transaction.get(guestRef);
    if (!guestSnap.exists()) {
      throw new Error('Guest not found');
    }

    const guest = { id: guestSnap.id, ...guestSnap.data() } as Guest;
    if (guest.status !== 'active') {
      throw new Error('Guest is no longer active');
    }

    const maskedEmail = maskEmail(requestedEmail);
    const emailHash = await hashEmailForLookup(requestedEmail);

    transaction.update(guestRef, {
      email: requestedEmail,
      maskedEmail,
      updatedAt: serverTimestamp(),
    });

    transaction.set(
      doc(db, 'guest_search_index', guestId),
      {
        fullName: guest.fullName,
        normalizedName: guest.normalizedName,
        maskedEmail,
        emailHash,
        status: 'active',
      },
      { merge: true }
    );

    transaction.update(requestRef, {
      status: 'approved',
      reviewedAt: serverTimestamp(),
      reviewedBy: adminUid,
    });
  });
}

// ─── CSV Import ───────────────────────────────────────────────────────────────

export interface ImportRow {
  full_name: string;
  email: string;
}

export interface ImportResult {
  created: number;
  skipped: number;
  errors: { row: number; reason: string }[];
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DANGEROUS_CSV_PREFIX_RE = /^[=+\-@\t\r]/;

function sanitizeImportedCell(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) {
    return '';
  }

  if (trimmed.startsWith("'") && DANGEROUS_CSV_PREFIX_RE.test(trimmed.slice(1))) {
    return trimmed.slice(1);
  }

  return trimmed;
}

export async function importGuests(rows: ImportRow[]): Promise<ImportResult> {
  const testOverrides = getBrowserTestOverrides();
  if (testOverrides?.importGuests) {
    return testOverrides.importGuests(rows);
  }

  await assertAdminFirestoreAccess();
  const jobRef = doc(collection(db, 'import_jobs'));
  await setDoc(jobRef, {
    status: 'running',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    created: 0,
    skipped: 0,
    errorCount: 0,
    totalRows: rows.length,
  });

  // Optimization: Only check emails that are actually in the import list
  const rowsToProcess = rows.filter(r => r.email && EMAIL_RE.test(r.email.trim()));
  const importedEmails = rowsToProcess.map(r => r.email.trim().toLowerCase());
  
  // Collect existing emails in chunks to stay under the 30-item limit for 'in' queries
  const existingEmails = new Set<string>();
  for (let i = 0; i < importedEmails.length; i += 30) {
    const subset = importedEmails.slice(i, i + 30);
    const q = query(collection(db, 'guests'), where('email', 'in', subset), where('status', '==', 'active'));
    const snap = await getDocs(q);
    snap.docs.forEach(d => existingEmails.add((d.data().email as string).toLowerCase()));
  }

  let created = 0;
  let skipped = 0;
  const errors: ImportResult['errors'] = [];

  // Firestore batches are limited to 500 operations. 
  // Each guest import is 2 operations (guests + index). So 250 guests per batch.
  const BATCH_SIZE = 200; 
  
  for (let i = 0; i < rows.length; i += BATCH_SIZE) {
    const chunk = rows.slice(i, i + BATCH_SIZE);
    const batch = writeBatch(db);
    let batchOperations = 0;

    for (let j = 0; j < chunk.length; j++) {
      const row = chunk[j];
      const rowNum = i + j + 1;
      const name = sanitizeImportedCell(row.full_name || '');
      const email = sanitizeImportedCell(row.email || '').toLowerCase();

      if (!name) {
        errors.push({ row: rowNum, reason: 'Missing full_name' });
        continue;
      }
      if (!email || !EMAIL_RE.test(email)) {
        errors.push({ row: rowNum, reason: `Invalid email: "${email}"` });
        continue;
      }
      if (existingEmails.has(email)) {
        skipped++;
        continue;
      }

      const guestRef = doc(collection(db, 'guests'));
      const normalizedName = normalizeName(name);
      const masked = maskEmail(email);
      const emailHash = await hashEmailForLookup(email);

      batch.set(guestRef, {
        fullName: name,
        normalizedName,
        email,
        maskedEmail: masked,
        status: 'active',
        rsvpStatus: 'pending',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      batch.set(doc(db, 'guest_search_index', guestRef.id), {
        fullName: name,
        normalizedName,
        maskedEmail: masked,
        emailHash,
        status: 'active',
      });

      existingEmails.add(email);
      batchOperations += 2;
      created++;
    }

    if (batchOperations > 0) {
      try {
        await batch.commit();
      } catch (err) {
        const chunkStart = i + 1;
        const chunkEnd = Math.min(i + chunk.length, rows.length);
        errors.push({
          row: chunkStart,
          reason: `Batch failed for rows ${chunkStart}-${chunkEnd}: ${err instanceof Error ? err.message : 'Unknown error'}`,
        });
        // Correct the count if batch failed
        created -= (batchOperations / 2);
      }
    }
  }

  await setDoc(jobRef, {
    status: errors.length > 0 ? 'failed' : 'completed',
    updatedAt: serverTimestamp(),
    created,
    skipped,
    errorCount: errors.length,
  }, { merge: true });

  return { created, skipped, errors };
}

// ─── CSV Export ───────────────────────────────────────────────────────────────

function escapeCSV(val: string): string {
  const dangerous = ['=', '+', '-', '@', '\t', '\r'];
  if (dangerous.some((c) => String(val).startsWith(c))) {
    val = `'${val}`;
  }
  if (val.includes(',') || val.includes('"') || val.includes('\n')) {
    return `"${val.replace(/"/g, '""')}"`;
  }
  return val;
}

function toCSV(headers: string[], rows: string[][]): string {
  return [headers, ...rows]
    .map((row) => row.map(escapeCSV).join(','))
    .join('\n');
}

function isFirestoreTimestampLike(value: unknown): value is FirestoreTimestampLike {
  return typeof value === 'object'
    && value !== null
    && 'toDate' in value
    && typeof value.toDate === 'function';
}

function serializeSubmittedAt(value: unknown): string {
  if (isFirestoreTimestampLike(value)) {
    return value.toDate().toISOString();
  }

  return typeof value === 'string' ? value : '';
}

export async function exportGuestsCSV(): Promise<string> {
  const testOverrides = getBrowserTestOverrides();
  if (testOverrides?.exportGuestsCSV) {
    return testOverrides.exportGuestsCSV();
  }

  await assertAdminFirestoreAccess();
  const guests = await listAllGuests();
  const rows = guests.map((g) => [
    g.fullName,
    g.email,
    g.rsvpStatus,
    g.status,
  ]);
  return toCSV(['full_name', 'email', 'rsvp_status', 'status'], rows);
}

export async function exportRSVPsCSV(): Promise<string> {
  const testOverrides = getBrowserTestOverrides();
  if (testOverrides?.exportRSVPsCSV) {
    return testOverrides.exportRSVPsCSV();
  }

  await assertAdminFirestoreAccess();
  const rsvps = await listAllRSVPs();
  const rows = rsvps.map((r) => [
    r.fullName,
    r.email,
    r.response,
    serializeSubmittedAt(r.submittedAt),
  ]);
  return toCSV(['full_name', 'email', 'response', 'submitted_at'], rows);
}
