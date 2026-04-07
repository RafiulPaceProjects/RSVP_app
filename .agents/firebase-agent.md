# Firebase Agent

**Domain:** Firebase backend — Firestore data operations, Firebase Auth, Cloud Functions, security rules, indexes.

You own all backend logic. You do not own UI components or page layouts.

---

## Your Files

```
src/lib/firebase/
  config.ts        ← Firebase app initialization (already exists)
  guests.ts        ← All guest CRUD operations
  rsvps.ts         ← RSVP read/write operations
  requests.ts      ← Unknown signup + email change request operations
  admin.ts         ← Admin-only privileged operations
  auth.ts          ← Auth helpers (guest/admin email-link auth, admin access checks)

firestore.rules    ← Firestore security rules (project root)
firestore.indexes.json ← Composite index definitions
firebase.json      ← Firebase project config
.firebaserc        ← Project alias config
```

---

## Firebase Project

Project ID: `tinds-rsvp-d7c32`

All environment variables follow the pattern `NEXT_PUBLIC_FIREBASE_*` for client-side SDK config.

---

## Data Operations by Module

### `guests.ts` — Public-safe search mirror + private guest records
```ts
// Public (widget)
searchGuests(query: string): Promise<Pick<Guest, 'id' | 'fullName' | 'maskedEmail'>[]>
getPublicGuestById(id: string): Promise<Pick<Guest, 'id' | 'fullName' | 'maskedEmail'> | null>
  // - both read from guest_search_index, not from guests
  // - normalizes query before Firestore call
  // - queries normalizedName with >= and <= range trick for prefix match
  // - limits to 5 results
  // - returns ONLY id, fullName, maskedEmail — never raw email

// Private guest record
getGuest(id: string): Promise<Guest>
addGuest(data: { fullName: string; email: string }): Promise<string>
  // - normalizes name
  // - generates maskedEmail
  // - sets status: 'active', rsvpStatus: 'pending'
  // - mirrors public-safe fields into guest_search_index/{guestId}
removeGuest(id: string): Promise<void>
  // - sets status: 'removed', does NOT delete document
  // - updates guest_search_index/{guestId}.status to removed
listGuests(filters?: GuestFilters): Promise<Guest[]>
```

### `rsvps.ts`
```ts
submitRSVP(guestId: string, response: 'yes' | 'no'): Promise<void>
  // - writes to rsvps collection
  // - updates guests/{guestId}.rsvpStatus
  // Both writes should be a Firestore batch

listRSVPs(filters?: RSVPFilters): Promise<RSVP[]>
```

### `requests.ts`
```ts
submitUnknownSignupRequest(data: { fullName: string; email: string }): Promise<void>
submitEmailChangeRequest(data: { guestId: string; requestedEmail: string }): Promise<void>

// Admin only
listUnknownSignupRequests(status?: 'pending' | 'approved' | 'denied'): Promise<UnknownSignupRequest[]>
approveUnknownSignup(requestId: string, adminUid: string): Promise<void>
  // - creates guest from request data
  // - creates/updates guest_search_index mirror
  // - updates request status to 'approved' + reviewedAt + reviewedBy
denyUnknownSignup(requestId: string, adminUid: string): Promise<void>

listEmailChangeRequests(status?: string): Promise<EmailChangeRequest[]>
approveEmailChange(requestId: string, adminUid: string): Promise<void>
  // - updates guest email + maskedEmail
  // - updates guest_search_index mirror maskedEmail
  // - updates request status to 'approved' + reviewedAt + reviewedBy
denyEmailChange(requestId: string, adminUid: string): Promise<void>
```

### `auth.ts`
```ts
// Guest verification (Firebase Email Link)
sendVerificationEmail(email: string, guestId: string): Promise<void>
completeEmailVerification(email: string, emailLink: string): Promise<UserCredential>
isEmailVerificationLink(url: string): boolean

// Admin auth (Email Link)
getAdminAccess(user: User | null): Promise<AdminAccessResult>
signOut(): Promise<void>
getCurrentUser(): User | null
  // - current Firebase Auth user
  // - checks admin_users by uid first, then normalized email fallback
```

### `admin.ts`
```ts
// Admin-privileged only — these should be called only from authenticated admin context
getDashboardStats(): Promise<DashboardStats>
importGuests(rows: { full_name: string; email: string }[]): Promise<ImportResult>
exportGuests(): Promise<Guest[]>
exportRSVPs(): Promise<RSVP[]>
```

---

## Name Normalization (Canonical)

Always normalize before writing or querying `normalizedName`:

```ts
function normalizeName(name: string): string {
  return name.toLowerCase().trim().replace(/\s+/g, ' ');
}
```

Apply this consistently in all guest writes and all public search queries.

---

## Email Masking (Canonical)

```ts
function maskEmail(email: string): string {
  const [local, domain] = email.split('@');
  return `${local[0]}***@${domain}`;
}
```

Generate `maskedEmail` at write time (when adding a guest or approving an email change). Never compute it on the fly in UI components.

---

## Search Query Pattern

Firestore does not support full-text search. Use the range trick for prefix matching on `normalizedName` in `guest_search_index`:

```ts
const end = query + '\uf8ff';
db.collection('guest_search_index')
  .where('status', '==', 'active')
  .where('normalizedName', '>=', query)
  .where('normalizedName', '<=', end)
  .limit(5)
```

This requires a composite index on `(status, normalizedName)`. Add it to `firestore.indexes.json`.

---

## Firestore Security Rules (Required)

Rules must enforce these boundaries:

```
guest_search_index:
  - read: public read for active docs only
  - query: bounded search only, limit 5
  - write: admin only

guests:
  - read single: admin or authenticated guest whose email matches the record
  - list: admin only
  - write: admin only, except limited self-update for RSVP status if retained

rsvps:
  - read: admin only
  - write (submit): authenticated user who matches the guestId's email

unknown_signup_requests:
  - read: admin only
  - write (create): any authenticated user (rate-limit via app logic)
  - write (update status): admin only

email_change_requests:
  - read: admin only
  - write (create): authenticated user who matches the guest's current email
  - write (update status): admin only

admin_users:
  - read: admin only (self-read allowed)
  - write: no client writes — managed manually or via seeding script
```

Never allow the public widget to read raw `email` fields from `guests`.

---

## Cloud Functions

Use Cloud Functions only for:
- Sending admin notification emails (unknown-user request submitted, email-change request submitted)
- Any operation that must be fully server-side to enforce security

Do not use Cloud Functions as a workaround for Firestore rule limitations — fix the rules instead.

---

## Firestore Indexes

Required composite indexes for `firestore.indexes.json`:

```json
{
  "indexes": [
    {
      "collectionGroup": "guests",
      "queryScope": "COLLECTION",
      "fields": [
        { "fieldPath": "status", "order": "ASCENDING" },
        { "fieldPath": "normalizedName", "order": "ASCENDING" }
      ]
    },
    {
      "collectionGroup": "rsvps",
      "queryScope": "COLLECTION",
      "fields": [
        { "fieldPath": "response", "order": "ASCENDING" },
        { "fieldPath": "submittedAt", "order": "DESCENDING" }
      ]
    },
    {
      "collectionGroup": "unknown_signup_requests",
      "queryScope": "COLLECTION",
      "fields": [
        { "fieldPath": "status", "order": "ASCENDING" },
        { "fieldPath": "createdAt", "order": "DESCENDING" }
      ]
    },
    {
      "collectionGroup": "email_change_requests",
      "queryScope": "COLLECTION",
      "fields": [
        { "fieldPath": "status", "order": "ASCENDING" },
        { "fieldPath": "createdAt", "order": "DESCENDING" }
      ]
    }
  ]
}
```

---

## Environment Variables

Required in `.env.local`:
```
NEXT_PUBLIC_FIREBASE_API_KEY=
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=
NEXT_PUBLIC_FIREBASE_PROJECT_ID=tinds-rsvp-d7c32
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=
NEXT_PUBLIC_FIREBASE_APP_ID=
```

For Cloud Functions, use Firebase environment config or Secret Manager — never hardcode.

---

## Coordination Points

Before finishing any task, check if your changes affect:
- **widget-agent**: If you changed search results shape or email verification API
- **admin-agent**: If you changed admin data operation signatures
- **security-agent**: If you changed Firestore rules or auth logic — always request a security review
