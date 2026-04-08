import crypto from 'node:crypto';
import admin from 'firebase-admin';

if (!process.env.FIRESTORE_EMULATOR_HOST) {
  throw new Error('This script is for the Firestore emulator only. Set FIRESTORE_EMULATOR_HOST before running it.');
}

if (!admin.apps.length) {
  admin.initializeApp({
    projectId: process.env.GCLOUD_PROJECT || process.env.GOOGLE_CLOUD_PROJECT || 'demo-tinds-rsvp',
  });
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

const sampleGuests = [
  { id: 'sample-guest-01', fullName: 'Alice Mercer', email: 'alice.mercer@sample.local' },
  { id: 'sample-guest-02', fullName: 'Alicia Monroe', email: 'alicia.monroe@sample.local' },
  { id: 'sample-guest-03', fullName: 'Alina Patel', email: 'alina.patel@sample.local' },
  { id: 'sample-guest-04', fullName: 'Alistair Chen', email: 'alistair.chen@sample.local' },
  { id: 'sample-guest-05', fullName: 'Alisha Gomez', email: 'alisha.gomez@sample.local' },
  { id: 'sample-guest-06', fullName: 'Allison Park', email: 'allison.park@sample.local' },
  { id: 'sample-guest-07', fullName: 'Samantha Reed', email: 'samantha.reed@sample.local' },
  { id: 'sample-guest-08', fullName: 'Samuel Ortega', email: 'samuel.ortega@sample.local' },
  { id: 'sample-guest-09', fullName: 'Samira Khan', email: 'samira.khan@sample.local' },
  { id: 'sample-guest-10', fullName: 'Marco Diaz', email: 'marco.diaz@sample.local' },
  { id: 'sample-guest-11', fullName: 'Maria Santos', email: 'maria.santos@sample.local' },
  { id: 'sample-guest-12', fullName: 'Maren Liu', email: 'maren.liu@sample.local' },
  { id: 'sample-guest-13', fullName: 'Jordan Blake', email: 'jordan.blake@sample.local' },
  { id: 'sample-guest-14', fullName: 'Priya Nair', email: 'priya.nair@sample.local' },
  { id: 'sample-guest-15', fullName: 'Diego Alvarez', email: 'diego.alvarez@sample.local' },
  { id: 'sample-guest-16', fullName: 'Nia Johnson', email: 'nia.johnson@sample.local' },
  { id: 'sample-guest-17', fullName: 'Evelyn Carter', email: 'evelyn.carter@sample.local' },
  { id: 'sample-guest-18', fullName: 'Caleb Turner', email: 'caleb.turner@sample.local' },
  { id: 'sample-guest-19', fullName: 'Harper Owens', email: 'harper.owens@sample.local' },
  { id: 'sample-guest-20', fullName: 'Zoe Mitchell', email: 'zoe.mitchell@sample.local' },
];

async function main() {
  const batch = db.batch();

  for (const guest of sampleGuests) {
    const normalizedEmail = normalizeEmail(guest.email);
    const normalizedName = normalizeName(guest.fullName);
    const maskedEmail = maskEmail(normalizedEmail);
    const emailHash = hashEmail(normalizedEmail);
    const createdAt = admin.firestore.Timestamp.now();

    batch.set(db.collection('guests').doc(guest.id), {
      fullName: guest.fullName,
      normalizedName,
      email: normalizedEmail,
      maskedEmail,
      status: 'active',
      rsvpStatus: 'pending',
      createdAt,
      updatedAt: createdAt,
    });

    batch.set(db.collection('guest_search_index').doc(guest.id), {
      fullName: guest.fullName,
      normalizedName,
      maskedEmail,
      emailHash,
      status: 'active',
    });
  }

  await batch.commit();
  console.log(`Seeded ${sampleGuests.length} sample guests into the Firestore emulator.`);
  console.log('Try search prefixes like ali, sam, or mar to exercise the fuzzy lookup path.');
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});