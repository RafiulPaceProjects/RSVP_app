# Tinds RSVP

Focused RSVP system with two surfaces:

- Public widget at `/widget/*` for guest search, email verification, RSVP, and request review
- Internal admin panel at `/admin/*` for guest management and review queues

The app uses Next.js 16, React 19, Tailwind CSS v4, and Firebase.

## Current Architecture

- `src/app/layout.tsx` loads the `Epilogue` and `Manrope` fonts and applies the global theme
- `src/app/page.tsx` is a client-side fallback that redirects `/` to `/widget/search`
- `next.config.ts` uses `output: "export"`, so the site is built as a static export
- `firebase.json` serves the generated `out/` directory, deploys Firebase Functions, and sets the iframe headers for `/widget/**`
- `src/lib/test-overrides.ts` lets Playwright stub Firebase-dependent flows in-browser

## Routes

Widget:

- `/widget/search`
- `/widget/verify`
- `/widget/rsvp`
- `/widget/request-review`
- `/widget/success`

Admin:

- `/admin/login`
- `/admin/dashboard`
- `/admin/guests`
- `/admin/rsvps`
- `/admin/unknown-signups`
- `/admin/email-change-requests`
- `/admin/import-export`

## Data Flow

Guest records live in `guests`. Public widget search and verification read `guest_search_index` through Firebase callable functions instead of direct Firestore access.

Canonical collections used by the current implementation:

- `guests`
- `guest_search_index`
- `rsvps`
- `unknown_signup_requests`
- `email_change_requests`
- `admin_users`

Important behavior:

- Widget search activates after 3 characters and limits results to 5
- Search returns only `id`, `fullName`, and `maskedEmail`
- Email verification uses Firebase Email Link auth
- RSVP submission writes both an RSVP document and the guest `rsvpStatus` in a batch
- Unknown-user requests are created through a Firebase callable function and reviewed in admin
- Email-change requests are written from the client after email-link verification and reviewed in admin
- Admin access is checked with Firebase Auth plus `admin_users` lookup only

## Firebase Notes

- Client SDK config comes from `NEXT_PUBLIC_FIREBASE_*` environment variables
- Project ID defaults to `tinds-rsvp-d7c32`
- Firestore rules live in `firestore.rules`
- Indexes live in `firestore.indexes.json`
- Firebase callable functions live in `functions/`
- `guest_search_index` must stay in sync with `guests`; run the verification script before launch and after any bulk guest update

## Local Development

```bash
npm install
npm run dev
```

For a full local Firebase-backed workflow, use:

```bash
npm run dev:local
```

To run the app against local Firebase emulators, start the emulators in a separate terminal and enable emulator mode for the browser app:

```bash
NEXT_PUBLIC_USE_FIREBASE_EMULATORS=true \
	NEXT_PUBLIC_FIREBASE_PROJECT_ID=demo-tinds-rsvp \
	npm run dev

firebase emulators:start --config firebase.json --project demo-tinds-rsvp --only auth,firestore,functions
```

The app connects to the local Firestore, Functions, and Auth emulators when `NEXT_PUBLIC_USE_FIREBASE_EMULATORS=true` is set.

To load sample guest data into the local Firestore emulator for fuzzy search testing:

```bash
cd functions
FIRESTORE_EMULATOR_HOST=127.0.0.1:8088 \
	GCLOUD_PROJECT=demo-tinds-rsvp \
	npm run seed:sample-guests
```

The sample set includes 20 guests and several names that share the same first three letters, so prefix searches like `ali`, `sam`, and `mar` return multiple matches.

Useful checks:

```bash
npm run lint
npm run ops:smoke
npx playwright test
```

The Playwright suite covers the widget and admin route structure. It relies on `window.__TEST_OVERRIDES__` to stub Firebase behavior during browser tests.

## Hosting

Firebase Hosting serves the static export from `out/`.

- The root path redirects to `/widget/search`
- Widget iframe headers are configured in `firebase.json`, not in Next.js route headers

## Deployment Runbook

### Required environment and setup

- Root app dependencies installed with `npm install`
- Functions dependencies installed in `functions/` with `npm install`
- Firebase project selected in `.firebaserc`
- Admin credentials available for Firebase Admin SDK scripts
- A staging Firebase project or preview target is available for a pre-production validation pass

### Pre-launch checklist

1. Install dependencies and confirm the app builds locally:

```bash
npm install
cd functions && npm install
npm run lint
npm run build
```

2. Seed at least one admin user out of band:

```bash
cd functions
npm run seed:admin-user -- --uid <firebase_uid> --email <admin_email>
```

3. Backfill the public guest search index after guest data changes that predate the callable-function rollout:

```bash
cd functions
npm run backfill:guest-search-index
```

4. Verify the guest search index is consistent before deploy:

```bash
cd functions
npm run verify:guest-search-index
```

5. Run local smoke checks from the repo root:

```bash
npm run lint
npm run build
npm run ops:smoke
npx playwright test tests/widget.spec.ts tests/admin.spec.ts
```

### Staging validation

Deploy the same build and Firebase config to a staging project first, then validate the real flows with live Firebase services:

1. Open the widget search page and confirm search returns only masked guest data.
2. Complete guest verification with a real email-link flow.
3. Submit both RSVP responses and confirm they persist.
4. Submit an unknown-user request and an email-change request.
5. Log into the admin panel with a seeded admin account.
6. Review at least one pending request and confirm the admin write paths work.
7. Re-run `npm run verify:guest-search-index` against the staging project after any bulk import or backfill.

### Production deploy

1. Deploy in this order:

```bash
cd functions && npm install
firebase deploy --only firestore:rules
firebase deploy --only firestore:indexes
firebase deploy --only functions
firebase deploy --only hosting
```

2. After deploy, verify the public widget and admin panel against production with at least one end-to-end happy path in each surface.

### Rollback notes

- If a Functions deploy fails, do not proceed to hosting until callable endpoints are healthy.
- If guest search or verification breaks in production, rerun the guest search index verification and backfill scripts first.
- Admin access is controlled only through `admin_users`; recovery means reseeding or correcting admin documents, not re-enabling an in-app bootstrap route.

## Implementation Notes

- The widget is intentionally iframe-first and keeps a compact centered card layout
- The admin shell is client-side guarded in `src/app/admin/layout.tsx`; Firestore rules remain the real security boundary
- Admin users must be seeded out of band before production rollout; there is no in-app bootstrap route
- CSV export escapes spreadsheet formula prefixes before download
- `guest_search_index` consistency is operationally important because the public widget and verification flows depend on the mirror staying in sync with `guests`

## Source Docs

- [`AGENTS.md`](/Users/rafiulhaider/go/RSVP%20App/AGENTS.md)
- [`DESIGN/DESIGN.md`](/Users/rafiulhaider/go/RSVP%20App/DESIGN/DESIGN.md)
