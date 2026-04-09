import admin from 'firebase-admin';
import {
  enforceRateLimit,
  validateGuestId,
  validateSearchQuery,
} from './shared.js';

if (!admin.apps.length) {
  admin.initializeApp();
}

const db = admin.firestore();

export async function publicGuestSearchHandler(request, { firestore = db, now = Date.now } = {}) {
  await enforceRateLimit(request, 'publicGuestSearch', 18, 2 * 60 * 1000, firestore, now);

  const normalizedQuery = validateSearchQuery(request.data?.query ?? '');
  const end = `${normalizedQuery}\uf8ff`;
  const snapshot = await firestore
    .collection('guest_search_index')
    .where('status', '==', 'active')
    .where('normalizedName', '>=', normalizedQuery)
    .where('normalizedName', '<=', end)
    .limit(5)
    .get();

  return {
    results: snapshot.docs.map((doc) => ({
      id: doc.id,
      fullName: doc.get('fullName'),
      maskedEmail: doc.get('maskedEmail'),
    })),
  };
}

export async function publicGuestVerificationSummaryHandler(
  request,
  { firestore = db, now = Date.now } = {}
) {
  await enforceRateLimit(request, 'publicGuestVerificationSummary', 30, 2 * 60 * 1000, firestore, now);

  const guestId = validateGuestId(request.data?.guestId ?? '');

  const snapshot = await firestore.collection('guest_search_index').doc(guestId).get();
  if (!snapshot.exists || snapshot.get('status') !== 'active') {
    return { guest: null };
  }

  return {
    guest: {
      id: snapshot.id,
      fullName: snapshot.get('fullName'),
      maskedEmail: snapshot.get('maskedEmail'),
    },
  };
}
