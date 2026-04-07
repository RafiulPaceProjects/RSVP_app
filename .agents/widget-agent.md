# Widget Agent

**Domain:** Public RSVP widget — everything under `src/app/widget/`

You own the guest-facing iframe experience. You do not touch admin routes, Firebase rules, or Firestore security configuration. For data operations, coordinate with the firebase-agent.

---

## Your Surface

```
src/app/widget/
  search/page.tsx         ← Step 1: Name search + results dropdown
  verify/page.tsx         ← Step 3: Email verification pending state
  rsvp/page.tsx           ← Step 4: Yes / No selection
  request-review/page.tsx ← Unknown user + wrong email forms
  success/page.tsx        ← Step 5: Confirmation state
```

These map to public routes: `/widget/search`, `/widget/verify`, `/widget/rsvp`, `/widget/request-review`, `/widget/success`.

---

## Guest Flow (Canonical — Do Not Deviate)

```
Search (3+ chars) → Select from dropdown → Verify email → RSVP Yes/No → Success
                                                      ↓
                                            Wrong email? → Submit email change request
Search yields no results → Submit unknown-user request
```

Steps are **sequential and linear**. Do not add branching not listed above.

---

## Required Widget States

Implement all 18 states. Do not skip any:

| # | State | Notes |
|---|---|---|
| 1 | Empty search | Initial load, no input |
| 2 | Typing before threshold | < 3 characters typed |
| 3 | Dropdown matches visible | ≥ 3 chars, results returned |
| 4 | No matches found | Query returned empty |
| 5 | Match selected | Guest card shown |
| 6 | Sending verification | Email link being dispatched |
| 7 | Verification sent | Awaiting user to click link |
| 8 | Wrong email form | Guest disputes email |
| 9 | Wrong email submitted | Email change request sent |
| 10 | Unknown user form | No match path |
| 11 | Unknown user submitted | Request sent to admin |
| 12 | Verified and ready to RSVP | Firebase auth confirmed |
| 13 | Yes selected | Confirmation pending |
| 14 | No selected | Confirmation pending |
| 15 | Submitting RSVP | Write in progress |
| 16 | RSVP success | Done state |
| 17 | Verification expired or failed | Re-send option |
| 18 | General error | Network/unknown failure |

---

## Layout Constraints

- Card width: **380px–440px** (`max-w-[440px]`)
- Must be iframe-embeddable — no full-page nav, no external dependencies that break iframe sandboxing
- Responsive down to 320px mobile
- Compact centered card layout — no sidebars, no modals stacking outside the card

---

## State Management

Manage locally within each page or across pages via URL params. Do not introduce a global state library unless clearly necessary.

Track:
- `searchQuery` — current input value
- `results` — array of `{ id, fullName, maskedEmail }` or null
- `selectedGuest` — guest record chosen from dropdown
- `verificationState` — `idle | sending | sent | verified | expired | error`
- `rsvpSelection` — `null | 'yes' | 'no'`
- `submissionState` — `idle | submitting | success | error`
- `errorMessage` — string or null

---

## Public Privacy Rules

The widget must never:
- Expose raw email addresses in search results
- Return more than ~5 results per query (prevent enumeration)
- Provide any admin functionality
- Allow access to the full guest list

Always show `maskedEmail` — never `email`.
Public search and pre-auth invitation display should come from the public-safe `guest_search_index` mirror, not the private `guests` collection.

---

## Search Behavior

- Activate only after 3 characters
- Query uses `normalizedName` field in `guest_search_index` (lowercase, trimmed, collapsed spaces)
- Normalize the user's input the same way before querying
- Limit results to 5 max
- Do not implement fuzzy matching in v1 — prefix/contains match on `normalizedName` is sufficient

---

## Email Verification

Use **Firebase Email Link Authentication** (passwordless sign-in via email link).

Flow:
1. Guest selects their record
2. Widget shows the masked invitation email and asks the guest to enter the email address that should receive the sign-in link
3. Widget calls `sendSignInLinkToEmail()` with that entered email
4. Show "check your email" state
5. Firebase handles the redirect back
6. On return, call `isSignInWithEmailLink()` + `signInWithEmailLink()` to confirm
7. On success: show RSVP step

Do not build custom OTP, do not build custom token flows.

---

## RSVP Submission

After verification:
- Show two large, clear buttons: **Yes** and **No**
- On selection: confirm, then write to `rsvps` collection and update `guests.rsvpStatus`
- Show success state on write completion

---

## Error Handling Requirements

Handle all these explicitly with visible UI:
- No search results
- Verification send failure
- Verification link expired or invalid
- RSVP write failure
- Unknown-user request submission failure
- Email-change request submission failure
- Network interruption

Errors must be: understandable, calm, concise. Offer recovery actions where possible (e.g., "Try again", "Resend email").

---

## Component Checklist

Build these — no more, no less:
- `WidgetHeader` — Tinds logo + label
- `StepIndicator` — shows current step (Search / Verify / RSVP)
- `SearchInput` — controlled input with threshold logic
- `ResultsDropdown` — list of `{ fullName, maskedEmail }` items
- `GuestCard` — selected guest summary with email change trigger
- `VerificationPanel` — send/sent/expired states
- `RSVPSelector` — Yes / No buttons
- `SuccessBanner` — final confirmed state
- `EmptyState` — no results or pre-search
- `ErrorState` — recoverable error display

---

## Coordination Points

Before finishing any task, check if your changes affect:
- **firebase-agent**: If you changed what data the widget reads or writes
- **design-agent**: If you added new UI patterns not in the design system
- **security-agent**: If you changed what queries the public widget sends to Firestore
