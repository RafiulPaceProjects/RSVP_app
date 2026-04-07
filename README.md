# Tinds RSVP

Focused RSVP system with two surfaces:

- Public widget at `/widget/*` for guest search, verification, and RSVP
- Internal admin panel at `/admin/*` for guest management and request review

The app is built with Next.js 16, React 19, Tailwind CSS v4, and Firebase.

Authentication choices in the current workspace:

- Guests: Firebase Email Link Authentication
- Admins: Firebase Email Link Authentication with `admin_users` authorization checks

## Workspace status

The workspace is beyond initial scaffolding:

- Widget routes exist for search, verify, RSVP, success, and request review
- Admin routes exist for login, dashboard, guests, RSVPs, unknown signups, email changes, import/export, and bootstrap
- Firestore rules and indexes are checked into the repo
- Hosting is configured for static export through Firebase Hosting

Canonical product and agent guidance lives in [AGENTS.md](/Users/rafiulhaider/go/RSVP%20App/AGENTS.md).

## Architecture

Private guest records live in `guests`.

Public guest search uses `guest_search_index`, a public-safe mirror collection that stores only:

- `fullName`
- `normalizedName`
- `maskedEmail`
- `status`

That split exists so the widget can search invitations without exposing raw guest email addresses from the private `guests` collection.

Admin access is a two-step check:

1. Sign in with Firebase email-link auth
2. Authorize against `admin_users` by Firebase UID first, with normalized email fallback

## Routes

- `/widget/search`
- `/widget/verify`
- `/widget/rsvp`
- `/widget/request-review`
- `/widget/success`
- `/admin/login`
- `/admin/dashboard`
- `/admin/guests`
- `/admin/rsvps`
- `/admin/unknown-signups`
- `/admin/email-change-requests`
- `/admin/import-export`
- `/admin/bootstrap`

## Local development

Install dependencies and run the dev server:

```bash
npm install
npm run dev
```

Run checks:

```bash
npm run lint
```

Open `http://localhost:3000`. The root path redirects to `/widget/search`.

## Firebase

This repo expects client SDK config through `NEXT_PUBLIC_FIREBASE_*` variables.

Relevant Firebase files:

- `firebase.json`
- `firestore.rules`
- `firestore.indexes.json`
- `.firebaserc`

Project alias in this workspace currently points to `tinds-rsvp-d7c32`.

## Hosting model

Next.js is configured with `output: "export"` in `next.config.ts`, and Firebase Hosting serves the generated `out/` directory.

Widget iframe headers are defined in `firebase.json`, not in Next.js route headers.

## Notes for contributors

- Read the root [AGENTS.md](/Users/rafiulhaider/go/RSVP%20App/AGENTS.md) before making changes.
- Read the relevant file in `.agents/` before changing widget, admin, Firebase, design, or security-sensitive code.
- Do not treat this as a generic events platform. Scope is intentionally narrow.
