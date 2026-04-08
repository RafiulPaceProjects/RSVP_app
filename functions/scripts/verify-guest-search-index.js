import crypto from 'node:crypto';
import admin from 'firebase-admin';

if (!admin.apps.length) {
  admin.initializeApp();
}

const db = admin.firestore();

function normalizeName(name) {
  return String(name).toLowerCase().trim().replace(/\s+/g, ' ');
}

function normalizeEmail(email) {
  return String(email).trim().toLowerCase();
}

function maskEmail(email) {
  const atIndex = email.indexOf('@');
  if (atIndex <= 0) {
    return '***@***';
  }

  return `${email.slice(0, 1)}***@${email.slice(atIndex + 1)}`;
}

function hashEmail(email) {
  return crypto.createHash('sha256').update(normalizeEmail(email)).digest('hex');
}

async function main() {
  const guestSnapshot = await db.collection('guests').get();
  const indexSnapshot = await db.collection('guest_search_index').get();
  const mismatches = [];
  const guestIds = new Set();

  for (const guestDoc of guestSnapshot.docs) {
    const guest = guestDoc.data();
    const email = normalizeEmail(guest.email || '');
    const status = guest.status === 'removed' ? 'removed' : 'active';
    const expected = {
      fullName: guest.fullName,
      normalizedName: normalizeName(guest.fullName || ''),
      maskedEmail: email ? maskEmail(email) : '***@***',
      emailHash: email ? hashEmail(email) : null,
      status,
    };
    guestIds.add(guestDoc.id);

    const indexDoc = await db.collection('guest_search_index').doc(guestDoc.id).get();
    if (!indexDoc.exists) {
      mismatches.push({ id: guestDoc.id, reason: 'missing search index document' });
      continue;
    }

    const index = indexDoc.data();
    const wrongFields = Object.entries(expected)
      .filter(([field, value]) => index?.[field] !== value)
      .map(([field]) => field);

    if (wrongFields.length > 0) {
      mismatches.push({
        id: guestDoc.id,
        reason: `mismatched fields: ${wrongFields.join(', ')}`,
      });
    }
  }

  for (const indexDoc of indexSnapshot.docs) {
    if (guestIds.has(indexDoc.id)) {
      continue;
    }

    mismatches.push({
      id: indexDoc.id,
      reason: 'orphan search index document without a matching guest record',
    });
  }

  if (mismatches.length === 0) {
    console.log('guest_search_index is consistent with the guests collection.');
    return;
  }

  console.error('guest_search_index mismatches found:');
  for (const mismatch of mismatches) {
    console.error(`- ${mismatch.id}: ${mismatch.reason}`);
  }
  process.exitCode = 1;
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
