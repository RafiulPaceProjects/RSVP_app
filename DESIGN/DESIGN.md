# Design System

This project’s visual system is defined in `src/app/globals.css` and applied through the app shell in `src/app/layout.tsx`.

## Brand Direction

Tinds uses a calm, premium RSVP interface. The current codebase favors:

- compact card layouts
- strong hierarchy with minimal decoration
- warm surfaces instead of stark white panels
- red used only for the primary action in a view

The design should feel editorial and trustworthy, not dashboard-heavy.

## Tokens

Use the CSS variables and Tailwind theme tokens defined in `src/app/globals.css`:

| Token | Value | Purpose |
|---|---|---|
| `primary` | `#ED2E24` | Main CTA and brand accent |
| `primary-hover` | `#D92A21` | Hover state for primary actions |
| `primary-container` | `#E2251D` | Gradient endpoint for primary buttons |
| `surface` | `#f9f9f9` | Page background |
| `surface-container-low` | `#f3f3f3` | Inset sections, inputs, secondary surfaces |
| `surface-container-lowest` | `#ffffff` | Cards and elevated panels |
| `surface-container-highest` | `#e2e2e2` | Nav bars, separators, utility surfaces |
| `on-surface` | `#111111` | Headings and primary text |
| `on-surface-variant` | `#666666` | Supporting text and metadata |
| `outline-variant` | `#e7bdb7` | Fallback separator color |

Font mapping:

- Display: `Epilogue`
- Body/UI: `Manrope`

## Layout Rules

- Widget cards should stay within `max-w-[440px]`
- The widget is iframe-first and should avoid full-page chrome
- Admin pages should stay responsive and work on narrow screens
- Use rounded `xl`/`2xl` surfaces and `shadow-ambient` for elevated panels
- Prefer surface shifts over heavy borders for separation

The current code still uses light table separators and some dashed or outlined affordances where function requires them. Keep those as minimal as possible.

## Buttons

- Primary actions use a linear gradient from `#BC0007` to `#E2251D`
- Secondary actions use neutral surfaces with `on-surface` text
- Use `primary` sparingly so it remains the highest-signal element on the screen

## Inputs

- Inputs use `surface-container-low`
- Height is generally `h-12` in the widget and `h-10` to `h-12` in admin forms
- Focus states use a `primary` ring

## Motion

Keep motion light:

- simple fade-in for content arrival
- small spinner states for async work
- subtle hover transitions only

Avoid heavy animation or motion that competes with the form flow.

## Widget Patterns

- Search, verify, RSVP, request-review, and success are implemented as separate route pages
- Each screen uses the same centered card structure and consistent spacing
- Results, verification, and success states should remain compact and readable on mobile

## Admin Patterns

- The admin shell uses a flat top nav on `surface-container-highest`
- Dashboard content is arranged in summary cards plus utility sections
- Tables alternate `surface` and `surface-container-lowest`
- Review queues and import/export panels should remain practical and scannable

## Accessibility

- Keep text on `on-surface` or `on-surface-variant`
- Preserve visible focus rings
- Do not rely on color alone for state changes
- Keep primary text readable over the warm surface palette
