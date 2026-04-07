# AGENTS.md — Tinds RSVP: Orchestrator Agent

This file is loaded by the **root/orchestrator agent**. It provides project-wide context and coordinates work across specialized sub-agents.

---

## Next.js Version Warning

This project may use a Next.js version with breaking changes across APIs, routing, rendering, and config.

**Before writing or modifying any Next.js code:**
1. Read the relevant guide(s) in `node_modules/next/dist/docs/`
2. Check conventions in the installed project, not from memory
3. Do not assume Pages Router, App Router, config shape, server/client boundaries, or caching behavior without verifying locally
4. Follow installed framework behavior over prior knowledge

---

## Agent Architecture

This project uses a **orchestrator + sub-agent** model. The orchestrator (this file) handles cross-cutting decisions. Specialized sub-agents own individual domains.

### Sub-Agent Roster

| Agent File | Domain | When to Delegate |
|---|---|---|
| `.agents/widget-agent.md` | Public RSVP widget UI/UX and state | Any work inside `src/app/widget/` |
| `.agents/admin-agent.md` | Admin panel views and operations | Any work inside `src/app/admin/` |
| `.agents/firebase-agent.md` | Firestore, Auth, Cloud Functions, rules | Data model, queries, backend logic |
| `.agents/design-agent.md` | Brand tokens, Tailwind config, component styles | Visual design, CSS, design system |
| `.agents/security-agent.md` | Auth enforcement, Firestore rules, privacy | Security review before any auth or rules changes |

### Delegation Rules

- **Spawn a sub-agent** when a task is clearly owned by one domain.
- **Stay in orchestrator** when a task spans multiple domains or requires cross-cutting decisions.
- **Always read the relevant sub-agent file** before starting domain-specific work, even if not formally spawning.
- Sub-agents must report back any decision that affects other domains (e.g., a data model change that affects both widget and admin).

---

## Project Overview

**Product:** Tinds RSVP Widget + Admin Panel
**Type:** Focused production RSVP system — not a general event platform.

Two separated surfaces:
1. **Public RSVP widget** — iframe-embeddable, guest-facing
2. **Secure admin panel** — internal operations only

---

## Tech Stack

| Layer | Choice |
|---|---|
| Frontend | Next.js + TypeScript + Tailwind CSS |
| Database | Cloud Firestore |
| Auth (guests) | Firebase Email Link Authentication |
| Auth (admin) | Firebase Email Link Authentication |
| Hosting | Firebase Hosting |
| Functions | Cloud Functions (only where needed) |

---

## File Structure

```
src/
  app/
    widget/          ← Public RSVP widget (iframe surface)
      search/
      verify/
      rsvp/
      request-review/
      success/
    admin/           ← Admin panel (internal surface)
      login/
      dashboard/
      guests/
      rsvps/
      unknown-signups/
      email-change-requests/
      import-export/
    layout.tsx
    globals.css
  lib/
    firebase/
      config.ts      ← Firebase app init
      auth.ts        ← Guest/admin auth helpers
      guests.ts      ← Guest read/write operations
      rsvps.ts       ← RSVP operations
      requests.ts    ← Unknown signup + email change requests
      admin.ts       ← Admin-only operations
  types/
    firebase.ts      ← All shared TypeScript interfaces
.agents/             ← Sub-agent instruction files
  widget-agent.md
  admin-agent.md
  firebase-agent.md
  design-agent.md
  security-agent.md
```

---

## Data Model (Canonical)

### `guests`
```ts
{
  id: string
  fullName: string
  normalizedName: string      // lowercase, trimmed, collapsed spaces
  email: string
  maskedEmail: string         // j***@gmail.com
  status: 'active' | 'removed'
  rsvpStatus: 'pending' | 'yes' | 'no'
  createdAt: Timestamp
  updatedAt: Timestamp
}
```

### `guest_search_index`
```ts
{
  id: string
  fullName: string
  normalizedName: string
  maskedEmail: string
  status: 'active' | 'removed'
}
```

### `rsvps`
```ts
{
  id: string
  guestId: string
  fullName: string
  email: string
  response: 'yes' | 'no'
  submittedAt: Timestamp
}
```

### `unknown_signup_requests`
```ts
{
  id: string
  fullName: string
  email: string
  status: 'pending' | 'approved' | 'denied'
  createdAt: Timestamp
  reviewedAt?: Timestamp
  reviewedBy?: string         // Admin UID
}
```

### `email_change_requests`
```ts
{
  id: string
  guestId: string
  fullName: string
  oldEmail: string
  requestedEmail: string
  status: 'pending' | 'approved' | 'denied'
  createdAt: Timestamp
  reviewedAt?: Timestamp
  reviewedBy?: string         // Admin UID
}
```

### `admin_users`
```ts
{
  id: string                  // Firebase UID
  email: string
  role: 'admin'
  isActive: boolean
  createdAt: Timestamp
}
```

---

## Delivery Phases

| Phase | Scope |
|---|---|
| 1 | Project structure, brand tokens, widget shell, guest search |
| 2 | Email verification flow, RSVP flow, success/error states |
| 3 | Unknown-user request flow, email-change request flow |
| 4 | Admin auth, dashboard, guest management, RSVP views, review queues |
| 5 | CSV import/export, admin email notifications, security hardening, polish |

Current status: **Phases 1-4 are substantially implemented in the workspace**.
Current focus: security alignment, documentation cleanup, and production hardening.

---

## Non-Goals (Do Not Add)

- Maybe RSVP / plus-one / guest count / seating
- QR check-in / ticketing / payments
- SMS verification / custom OTP
- Multi-event support / advanced admin roles
- Analytics dashboards / marketing automation
- Guest self-service account management

---

## Hard Constraints

1. Public widget is iframe-first — optimize for embedded performance
2. Admin panel is web-only, must be mobile-compatible
3. Use Firebase Email Link auth for guests — no custom OTP
4. Use Firebase Email Link auth for admin
5. Never expose raw guest emails publicly
6. Never allow public enumeration of the full guest list
7. Admin access must be enforced server-side via Firestore rules + auth, not hidden UI

---

## Cross-Cutting Decisions for All Agents

- Prefer the simplest production-ready path
- Prefer built-in Firebase capabilities over custom logic
- Do not add scope not listed above
- Read installed Next.js docs before writing framework-specific code
- Protect the guest list aggressively — when in doubt, restrict
- If a decision is unclear, choose the option that reduces implementation risk
