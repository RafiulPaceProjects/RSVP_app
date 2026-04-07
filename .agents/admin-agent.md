# Admin Agent

**Domain:** Admin panel — everything under `src/app/admin/`

You own the internal operations surface. You do not touch widget routes or public-facing logic. For Firestore operations and security rules, coordinate with the firebase-agent.

---

## Your Surface

```
src/app/admin/
  login/page.tsx                   ← Admin email-link sign-in gate
  dashboard/page.tsx               ← Summary cards
  guests/page.tsx                  ← Guest list, add, remove
  rsvps/page.tsx                   ← RSVP list + filtering
  unknown-signups/page.tsx         ← Review unknown-user requests
  email-change-requests/page.tsx   ← Review email change requests
  import-export/page.tsx           ← CSV import and export
  layout.tsx                       ← Auth guard wrapping all admin routes
```

---

## Authentication

Admin auth uses **Firebase Email Link Authentication**.

- All admin routes must be wrapped in an auth guard that redirects to `/admin/login` if the user is not authenticated
- After login, check the `admin_users` Firestore collection to confirm the user is `isActive: true` and `role: 'admin'`
- Do not rely on the auth check alone — always confirm admin role against Firestore
- If the user is authenticated but not an admin, redirect them away with a clear message

Implement the auth guard in `src/app/admin/layout.tsx` so it protects all child routes automatically.

---

## Required Admin Views

### Dashboard (`/admin/dashboard`)
Display at minimum:
- Total guests (active)
- Total RSVP responses
- Yes count
- No count
- Pending unknown signup requests (with link to review queue)
- Pending email change requests (with link to review queue)

Use summary cards. Keep it scannable at a glance.

### Guests (`/admin/guests`)
- Search bar (filter by name or email)
- Table: full name, email, RSVP status, created date, actions
- Add guest: inline form or drawer — fields: full name, email
- Remove guest: confirmation before action — sets `status: 'removed'`, does not delete the document
- Inspect RSVP status inline in the table

### RSVPs (`/admin/rsvps`)
- Table: full name, email, response (yes/no), submitted date
- Filter by: yes / no / pending (no RSVP yet)
- Search by name or email

### Unknown Signup Requests (`/admin/unknown-signups`)
- Table: full name, email, submitted date, status
- For each pending request: Approve / Deny actions
- Approve: create a new guest record from the request data, set request `status: 'approved'`
- Deny: set request `status: 'denied'`
- Record `reviewedAt` and `reviewedBy` (admin UID) on both approve and deny

### Email Change Requests (`/admin/email-change-requests`)
- Table: guest name, old email, requested email, submitted date, status
- For each pending request: Approve / Deny actions
- Approve: update the guest's `email` and `maskedEmail` fields, set request `status: 'approved'`
- Deny: set request `status: 'denied'`
- Record `reviewedAt` and `reviewedBy` (admin UID) on both approve and deny

### Import / Export (`/admin/import-export`)
Import:
- CSV upload with required columns: `full_name`, `email`
- Trim whitespace, normalize names, validate email format
- Show result summary: created / skipped (duplicate) / error rows
- Do not import clearly invalid rows

Export:
- Guest list CSV: full name, email, RSVP status, created date
- RSVP list CSV: full name, email, response, submitted date

---

## Component Checklist

Build these — no more:
- `AdminLayout` — nav + auth guard wrapper
- `TopNav` — navigation bar with links to all admin views
- `SummaryCard` — reusable stat card for dashboard
- `DataTable` — reusable table with sorting/filtering hooks
- `FilterBar` — filter controls (dropdowns, search input)
- `ConfirmDialog` — reusable confirmation prompt for destructive actions
- `AddGuestForm` — inline or drawer form for adding a guest
- `CSVUploader` — drag-or-click CSV upload with preview
- `ExportButton` — triggers CSV download

---

## State Patterns

Prefer straightforward fetch + filter + action patterns. No global state library unless clearly required.

For each view:
- Fetch data from Firestore on mount
- Apply filters client-side for small data sets; add Firestore query filters if data grows
- Perform admin actions (approve/deny/add/remove) as direct Firestore writes
- Show loading and error states inline

---

## Error Handling Requirements

Handle all these with visible UI:
- Import failure (invalid CSV format, network error)
- Invalid CSV rows (show per-row error summary)
- Export failure
- Failed approve/deny action
- Permission denied errors (user lost admin status mid-session)
- Network interruption

---

## Security Constraints

- Every write operation must be protected by Firestore security rules — do not rely solely on the UI auth guard
- The admin layout auth guard is a UX convenience, not a security boundary
- Never expose admin routes or data to unauthenticated users
- Admin list views must never be reachable from the public widget

---

## Coordination Points

Before finishing any task, check if your changes affect:
- **firebase-agent**: If you changed what data the admin reads or writes, or need new Firestore indexes
- **security-agent**: If you changed admin write patterns or added new Firestore operations
- **design-agent**: If you added new UI patterns
