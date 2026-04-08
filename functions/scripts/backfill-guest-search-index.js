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
  const snapshot = await db.collection('guests').get();
  let writes = 0;
  let skipped = 0;

  for (const guestDoc of snapshot.docs) {
    const data = guestDoc.data();
    const email = normalizeEmail(data.email || '');
    const status = data.status === 'removed' ? 'removed' : 'active';
    const maskedEmail = email ? maskEmail(email) : '***@***';

    await db.collection('guest_search_index').doc(guestDoc.id).set({
      fullName: data.fullName,
      normalizedName: normalizeName(data.fullName || ''),
      maskedEmail,
      emailHash: email ? hashEmail(email) : null,
      status,
    }, { merge: true });

    writes += 1;
    if (!email) {
      skipped += 1;
    }
  }

  console.log(`Updated ${writes} guest_search_index records.`);
  if (skipped > 0) {
    console.log(`Note: ${skipped} guest records were missing email and were mirrored with placeholder metadata.`);
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
