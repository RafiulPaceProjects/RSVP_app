# Codebase Audit Log

Date: 2026-04-07

Scope: practical review of code logic, architecture, data flow, Firebase usage, auth, security boundaries, edge cases, and production readiness.

Verification: `npm run lint` passed.

## Findings

1. **CRITICAL** `unknown_signup_requests` accepts unauthenticated writes.
   - `firestore.rules:90-99`
   - `src/lib/firebase/requests.ts:32-49`
   - The rule comment says this is for users not in the guest list, but the rule itself does not require `signedIn()` or `emailVerified()`. Any unauthenticated client can create unlimited review requests, which turns the queue into a public write surface and creates an easy spam/abuse path.
   - Fix: require authenticated writes at minimum, and add server-side rate limiting or App Check if the request remains public-facing.

2. **HIGH** The public guest search index rules are too broad.
   - `firestore.rules:61-65`
   - `src/lib/firebase/guests.ts:33-56`
   - `src/lib/firebase/guests.ts:58-96`
   - `allow list` only checks `request.query.limit <= 5`, which means a client can read any five documents from `guest_search_index` without proving the query is actually a bounded name search. `allow get: if true` also makes every doc directly readable if the ID is known. Because the public index currently includes `emailHash`, this is broader than the intended masked-only public mirror.
   - Fix: tighten the read surface so only the exact widget search pattern is allowed, or move public search behind a callable/server endpoint.

3. **HIGH** Email verification falls back to weak masked-email matching when `emailHash` is missing.
   - `src/app/widget/verify/page.tsx:99-127`
   - `src/lib/firebase/guests.ts:77-96`
   - The exact-match path is good when `emailHash` exists, but the fallback only checks the first letter of the local part plus the domain. For legacy or partially migrated records, that accepts many non-identical emails and can send sign-in links to the wrong inbox.
   - Fix: make `emailHash` mandatory for verification or fail closed until the index is backfilled.

4. **MEDIUM** Admin auth failures are not handled in the layout guard.
   - `src/app/admin/layout.tsx:16-42`
   - `getAdminAccess(user)` is awaited inside the auth-state callback without a `try/catch`. A network error or Firestore failure can leave the panel stuck in the checking state or create an unhandled rejection, which is a real operational failure mode for the admin surface.
   - Fix: wrap the access check in error handling, surface a recoverable error, and clear `checking` on failure.

5. **MEDIUM** CSV import depends on a missing Firestore composite index.
   - `src/lib/firebase/admin.ts:341-346`
   - `firestore.indexes.json`
   - `importGuests()` queries `guests` with `where('email', 'in', ...)` plus `where('status', '==', 'active')`, but the current index file does not define a `guests(email, status)` composite. That import path will fail in production once Firestore enforces the index.
   - Fix: add the required composite index or change the import dedupe strategy so it does not depend on this query shape.

6. **MEDIUM** CSV import is not robust enough for real-world CSV input.
   - `src/app/admin/import-export/page.tsx:16-34`
   - `src/lib/firebase/admin.ts:334-423`
   - The parser is line-based and does not properly handle escaped quotes or multiline quoted fields. The import path also does not strip spreadsheet-formula prefixes before processing, so the code only partially addresses CSV injection concerns.
   - Fix: replace the parser with a real CSV parser and normalize dangerous leading characters on import, not just export.

7. **MEDIUM** Widget search can render stale results.
   - `src/app/widget/search/page.tsx:22-43`
   - Search requests are debounced, but there is no request sequencing or abort control. A slower response for an older query can overwrite a newer one, which produces confusing UI state under real network latency.
   - Fix: track request IDs or use an abortable fetch pattern so only the latest query can win.

8. **MEDIUM** The bootstrap backdoor is still shipped.
   - `firestore.rules:23-41`
   - `firestore.rules:135-140`
   - `src/app/admin/bootstrap/page.tsx:3-5`
   - The codebase still contains a permanent owner-email bypass plus a bootstrap route that the comments describe as one-time setup. That is fine only if you intentionally want a long-lived privileged backdoor in production; otherwise it is a hardening gap.
   - Fix: remove the bootstrap route and the owner-email bypass after initial seeding, or at least gate them behind an explicit build-time/dev-only switch.

## Notes

- The main widget and admin flows are implemented and the repo lints cleanly, so the biggest remaining problems are security boundaries, data integrity, and a few production-readiness gaps.
- The highest-priority items to address first are the unauthenticated signup rule, the over-broad public search rule, and the weak verification fallback.
