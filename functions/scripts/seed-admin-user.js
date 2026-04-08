import admin from 'firebase-admin';

if (!admin.apps.length) {
  admin.initializeApp();
}

const db = admin.firestore();
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function normalizeEmail(email) {
  return String(email).trim().toLowerCase();
}

function parseArgs(argv) {
  const args = {
    uid: '',
    email: '',
  };

  for (let i = 2; i < argv.length; i += 1) {
    const current = argv[i];
    const next = argv[i + 1];

    if (current === '--uid' && next) {
      args.uid = next.trim();
      i += 1;
      continue;
    }

    if (current === '--email' && next) {
      args.email = next.trim().toLowerCase();
      i += 1;
    }
  }

  return args;
}

async function main() {
  const { uid, email } = parseArgs(process.argv);
  if (!uid || !email) {
    throw new Error('Usage: node ./scripts/seed-admin-user.js --uid <firebase_uid> --email <admin_email>');
  }

  const normalizedEmail = normalizeEmail(email);
  if (!EMAIL_RE.test(normalizedEmail) || normalizedEmail.length > 254) {
    throw new Error('Admin email must be a valid email address.');
  }

  await db.collection('admin_users').doc(uid).set(
    {
      email: normalizedEmail,
      normalizedEmail,
      role: 'admin',
      isActive: true,
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
    },
    { merge: true }
  );

  console.log(`Seeded admin user ${email} (${uid}).`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
