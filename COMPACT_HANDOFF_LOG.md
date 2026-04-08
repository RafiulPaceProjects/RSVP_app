# Compact Handoff Log

Date: 2026-04-07

## Completed

### Priority 1
- Added Firebase callable functions in `functions/` for:
  - public guest search
  - public guest verification summary
  - unknown-signup submission
- Locked down `firestore.rules`:
  - no public `guest_search_index` reads
  - no client `unknown_signup_requests` creates
  - removed owner-email admin bypass
- Removed in-app admin bootstrap route:
  - deleted `src/app/admin/bootstrap/page.tsx`
- Switched public widget helpers to callable functions
- Added guest search index backfill script:
  - `functions/scripts/backfill-guest-search-index.js`

### Priority 2
- Added verified guest session context in widget auth flow
- RSVP page now requires:
  - matching auth email
  - matching `guestId`
  - matching verified guest context
- Admin review actions now enforce pending-only transitions
- Added duplicate/conflict checks for:
  - unknown signup approvals
  - email change approvals
- Tightened shared Firestore-facing types in `src/types/firebase.ts`
- Admin layout now shows retryable auth lookup failure state

### Priority 3
- Replaced naive CSV parsing in admin import UI with a real parser
- Import sanitization now strips spreadsheet-style prefixes before validation
- Import batch failures now report row-range context
- Export actions now show explicit success feedback
- Widget search now ignores stale async responses via request sequencing
- Admin error mapping improved in `src/lib/admin-ui.ts`

## Verification Already Run
- `npm run lint`
- `npm run build`
- `npx playwright test tests/widget.spec.ts tests/admin.spec.ts`

All passed at the end of the last implementation pass.

## Important Files
- `firestore.rules`
- `functions/src/index.js`
- `functions/scripts/backfill-guest-search-index.js`
- `src/lib/firebase/auth.ts`
- `src/lib/firebase/admin.ts`
- `src/lib/firebase/guests.ts`
- `src/lib/firebase/requests.ts`
- `src/app/widget/verify/page.tsx`
- `src/app/widget/rsvp/page.tsx`
- `src/app/admin/layout.tsx`
- `src/app/admin/import-export/page.tsx`

## Next Suggested Priority

### Priority 4: Production Ops and Maintainability
- add deploy/runbook docs
- add admin seeding script outside the app
- add guest search index verification script
- add lightweight smoke checks for rules/functions
- reconcile docs with current production flow

## Notes
- `functions/` dependencies still need to exist in the actual deployed environment.
- Admin bootstrap is now expected to be out-of-band only.
- Guest verification depends on `emailHash` being present for active search-index records.
