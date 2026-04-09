import admin from 'firebase-admin';
import {
  onDocumentCreated,
  onDocumentWrittenWithAuthContext,
} from 'firebase-functions/v2/firestore';

if (!admin.apps.length) {
  admin.initializeApp();
}

const db = admin.firestore();

function getSnapshotData(snapshot) {
  return snapshot?.exists ? snapshot.data() : null;
}

function buildReviewCaseId(sourceCollection, sourceId) {
  return `${sourceCollection}__${sourceId}`;
}

function summarizeChange(collectionName, sourceId, beforeData, afterData, authType, authId) {
  const operation = afterData ? (beforeData ? 'update' : 'create') : 'delete';
  const beforeStatus = beforeData?.status ?? null;
  const afterStatus = afterData?.status ?? null;
  const statusText = beforeStatus === afterStatus ? '' : ` status ${beforeStatus ?? 'null'}→${afterStatus ?? 'null'}`;
  const actorText = authId ? ` by ${authId}` : authType ? ` via ${authType}` : '';
  return `${operation} ${collectionName}/${sourceId}${statusText}${actorText}`;
}

async function refreshDashboardMetrics(firestore = db) {
  const [guests, yesRsvps, noRsvps, unknownReqs, emailReqs] = await Promise.all([
    firestore.collection('guests').where('status', '==', 'active').get(),
    firestore.collection('rsvps').where('response', '==', 'yes').get(),
    firestore.collection('rsvps').where('response', '==', 'no').get(),
    firestore.collection('unknown_signup_requests').where('status', '==', 'pending').get(),
    firestore.collection('email_change_requests').where('status', '==', 'pending').get(),
  ]);

  await firestore.collection('dashboard_metrics').doc('current').set({
    totalGuests: guests.size,
    totalRSVPs: yesRsvps.size + noRsvps.size,
    yesCount: yesRsvps.size,
    noCount: noRsvps.size,
    pendingUnknownSignups: unknownReqs.size,
    pendingEmailChanges: emailReqs.size,
    updatedAt: admin.firestore.FieldValue.serverTimestamp(),
  }, { merge: true });
}

async function syncGuestSearchIndex(event) {
  const guestId = event.params.guestId;
  const afterData = getSnapshotData(event.data?.after);
  const beforeData = getSnapshotData(event.data?.before);
  const ref = db.collection('guest_search_index').doc(guestId);

  if (!afterData) {
    await ref.set({
      fullName: beforeData?.fullName ?? '',
      normalizedName: beforeData?.normalizedName ?? '',
      maskedEmail: beforeData?.maskedEmail ?? '***@***',
      emailHash: beforeData?.emailHash ?? null,
      status: 'removed',
    }, { merge: true });
    return;
  }

  await ref.set({
    fullName: afterData.fullName ?? '',
    normalizedName: afterData.normalizedName ?? '',
    maskedEmail: afterData.maskedEmail ?? '***@***',
    emailHash: afterData.emailHash ?? beforeData?.emailHash ?? null,
    status: afterData.status ?? 'active',
  }, { merge: true });
}

async function syncReviewCase(event, kind) {
  const sourceCollection = kind === 'unknown_signup' ? 'unknown_signup_requests' : 'email_change_requests';
  const sourceId = event.params.requestId;
  const afterData = getSnapshotData(event.data?.after);
  const beforeData = getSnapshotData(event.data?.before);
  const ref = db.collection('review_cases').doc(buildReviewCaseId(sourceCollection, sourceId));

  if (!afterData) {
    await ref.delete().catch(() => {});
    return;
  }

  let currentEmail = null;
  if (kind === 'email_change' && afterData.guestId) {
    const guestSnap = await db.collection('guests').doc(afterData.guestId).get();
    currentEmail = guestSnap.exists ? guestSnap.get('email') ?? null : null;
  }

  await ref.set({
    sourceCollection,
    sourceId,
    kind,
    status: afterData.status ?? 'pending',
    fullName: afterData.fullName ?? '',
    email: kind === 'email_change' ? (currentEmail ?? afterData.requestedEmail ?? '') : (afterData.email ?? ''),
    requestedEmail: afterData.requestedEmail ?? null,
    currentEmail,
    createdAt: afterData.createdAt ?? beforeData?.createdAt ?? admin.firestore.FieldValue.serverTimestamp(),
    updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    reviewedAt: afterData.reviewedAt ?? null,
    reviewedBy: afterData.reviewedBy ?? null,
  }, { merge: true });
}

async function recordOutboxEvent(event, sourceCollection, sourceId, type, payload) {
  await db.collection('outbox_events').doc(`${event.id}:${type}`).set({
    type,
    sourceCollection,
    sourceId,
    status: 'queued',
    payload,
    createdAt: admin.firestore.FieldValue.serverTimestamp(),
  }, { merge: true });
}

async function recordAuditLog(event, sourceCollection) {
  const beforeData = getSnapshotData(event.data?.before);
  const afterData = getSnapshotData(event.data?.after);
  const sourceId = event.params.guestId ?? event.params.requestId ?? event.params.userId ?? 'unknown';
  await db.collection('audit_logs').doc(event.id).set({
    sourceCollection,
    sourceId,
    operation: afterData ? (beforeData ? 'update' : 'create') : 'delete',
    actorType: event.authType ?? null,
    actorId: event.authId ?? null,
    summary: summarizeChange(sourceCollection, sourceId, beforeData, afterData, event.authType, event.authId),
    createdAt: admin.firestore.FieldValue.serverTimestamp(),
  }, { merge: true });
}

async function processOutboxEvent(event) {
  const payload = event.data.data().payload ?? {};
  const recipient = typeof payload.recipient === 'string' ? payload.recipient : null;
  const status = recipient ? 'processed' : 'processed';

  await db.collection('email_delivery_logs').doc(event.id).set({
    outboxEventId: event.id,
    type: event.data.get('type'),
    status,
    recipient,
    createdAt: admin.firestore.FieldValue.serverTimestamp(),
    processedAt: admin.firestore.FieldValue.serverTimestamp(),
  }, { merge: true });

  await event.data.ref.set({
    status: 'processed',
    processedAt: admin.firestore.FieldValue.serverTimestamp(),
  }, { merge: true });
}

export const onGuestWritten = onDocumentWrittenWithAuthContext('guests/{guestId}', async (event) => {
  await Promise.all([
    syncGuestSearchIndex(event),
    recordAuditLog(event, 'guests'),
    refreshDashboardMetrics(),
  ]);
});

export const onRsvpWritten = onDocumentWrittenWithAuthContext('rsvps/{rsvpId}', async (event) => {
  await Promise.all([
    recordAuditLog(event, 'rsvps'),
    refreshDashboardMetrics(),
    recordOutboxEvent(event, 'rsvps', event.params.rsvpId, 'guest.rsvp.recorded', {
      guestId: event.params.rsvpId,
    }),
  ]);
});

export const onUnknownSignupWritten = onDocumentWrittenWithAuthContext(
  'unknown_signup_requests/{requestId}',
  async (event) => {
    await Promise.all([
      syncReviewCase(event, 'unknown_signup'),
      recordAuditLog(event, 'unknown_signup_requests'),
      refreshDashboardMetrics(),
      recordOutboxEvent(event, 'unknown_signup_requests', event.params.requestId, 'review.request.submitted', {
        requestType: 'unknown_signup',
        requestId: event.params.requestId,
      }),
    ]);
  }
);

export const onEmailChangeWritten = onDocumentWrittenWithAuthContext(
  'email_change_requests/{requestId}',
  async (event) => {
    await Promise.all([
      syncReviewCase(event, 'email_change'),
      recordAuditLog(event, 'email_change_requests'),
      refreshDashboardMetrics(),
      recordOutboxEvent(event, 'email_change_requests', event.params.requestId, 'review.request.submitted', {
        requestType: 'email_change',
        requestId: event.params.requestId,
      }),
    ]);
  }
);

export const onAdminUserWritten = onDocumentWrittenWithAuthContext('admin_users/{userId}', async (event) => {
  await Promise.all([
    recordAuditLog(event, 'admin_users'),
    refreshDashboardMetrics(),
  ]);
});

export const onOutboxCreated = onDocumentCreated('outbox_events/{eventId}', async (event) => {
  await processOutboxEvent(event);
});
