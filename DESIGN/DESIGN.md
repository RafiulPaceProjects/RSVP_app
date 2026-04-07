# Design System Specification: High-End Editorial

## 1. Overview & Creative North Star: "The Digital Curator"
The Creative North Star for this design system is **The Digital Curator**. This direction moves away from the "app-like" density of traditional SaaS and toward the intentionality of a high-end print magazine. 

To break the "template" look, we employ **Asymmetric Breathing Room**. Rather than perfectly centered grids, we use generous, offset whitespace and overlapping typography to create a sense of movement. This system rejects the rigid "box-in-a-box" layout in favor of layered, tonal surfaces that feel like fine stationery or architectural glass.

---

## 2. Colors & Surface Philosophy
The palette is rooted in a "Warm Neutral" foundation, punctuated by a high-chroma Primary Red that acts as a surgical strike of attention.

### Tonal Hierarchy
*   **Primary Brand Red (#ED2E24):** Used exclusively for high-intent actions and critical brand markers. It is the "red pen" of the editor.
*   **Surface Hierarchy (Nesting):** Avoid flat layouts. Use the tiered surface tokens to create "physical" depth:
    *   **Surface:** `#f9f9f9` (The canvas)
    *   **Surface Container Low:** `#f3f3f3` (Subtle inset sections)
    *   **Surface Container Lowest:** `#ffffff` (Elevated interactive cards)
    *   **Surface Container Highest:** `#e2e2e2` (Persistent navigation or utility bars)

### The "No-Line" Rule
**Explicit Instruction:** Prohibit the use of 1px solid borders for sectioning. Structural boundaries must be defined solely through background color shifts or the "Layering Principle." If a card sits on a `surface`, it should be `surface-container-lowest` (#FFFFFF). The contrast in hex value is the border.

### The "Glass & Texture" Rule
To elevate the UI beyond a standard framework, use **Glassmorphism** for floating elements (e.g., headers or dropdowns).
*   **Token:** `surface-container-lowest` at 85% opacity.
*   **Effect:** `backdrop-filter: blur(12px)`.
*   **Signature Texture:** Main CTAs should utilize a subtle 10-degree linear gradient from `primary` (#BC0007) to `primary-container` (#E2251D) to provide a "lit-from-within" professional polish.

---

## 3. Typography: Editorial Authority
The type system pairs the geometric clarity of **Manrope** with the expressive, high-contrast personality of **Epilogue**.

*   **Display & Headlines (Epilogue):** These are the "voice" of the media company. Use `display-lg` and `headline-md` with tighter letter-spacing (-0.02em) to mimic premium mastheads.
*   **Titles & Body (Manrope):** Designed for legibility. `body-lg` (1rem) is the workhorse for editorial content.
*   **Hierarchy Note:** Use `on-surface` (#111111) for headlines to ensure maximum authority, and `on-surface-variant` (#666666) for secondary metadata to create visual "quiet zones."

---

## 4. Elevation & Depth
We reject traditional "drop shadows" in favor of **Ambient Tonal Layering**.

*   **The Layering Principle:** Depth is achieved by stacking. A `surface-container-lowest` card placed on a `surface` background creates a natural lift.
*   **Ambient Shadows:** For floating modals or "active" states, use a "Ghost Shadow": `0px 12px 32px rgba(17, 17, 17, 0.04)`. The shadow color is a highly diluted version of the text color, not a neutral grey.
*   **The "Ghost Border" Fallback:** If accessibility requires a stroke, use `outline-variant` (#e7bdb7) at 20% opacity. It should be felt, not seen.

---

## 5. Components

### Buttons
*   **Primary:** High-chroma Red (`#ED2E24`). Height: 48px. Radius: `xl` (1.5rem). No border. Label: `title-sm` (Bold).
*   **Secondary/Tertiary:** No background. Use `on-surface` text with a "Ghost Border" that appears only on hover.
*   **Interaction:** On hover, shift from `primary` to `primary-hover` (#D92A21) with a 200ms ease-out transition.

### Input Fields
*   **Visual Style:** 48px height. Background: `surface-container-low` (#F3F3F3). 
*   **Focus State:** Shift background to `#FFFFFF` and add a 1.5px `primary` border. This "pop" mimics a spotlight effect on the active field.

### Editorial Cards
*   **Rules:** Forbid divider lines. Separate content using `spacing-lg` (1.5rem) or by shifting the background of the metadata area to `surface-container-low`.
*   **Corner Radius:** Consistently use `xl` (1.5rem / 20px) for all media-containing cards to maintain the "Soft Minimal" aesthetic.

### Compact Layout (Iframe-Ready)
*   **Target Width:** 380px–440px.
*   **Behavior:** Use "Full-Bleed" imagery where the photo touches the left and right edges, but text content is inset by `24px` to create a high-end margin feel.

---

## 6. Do’s and Don’ts

### Do
*   **Do** use asymmetrical margins. If the left margin is 24px, try a 32px right margin for headline elements to create an editorial "rag."
*   **Do** use `primary-brand-red` sparingly. It should be the most vibrant thing on the screen; if everything is red, nothing is important.
*   **Do** leverage `surface-bright` for hover states on white cards to create a "glow" effect.

### Don't
*   **Don't** use 1px solid black or dark grey borders. They feel "cheap" and structural.
*   **Don't** use standard "Material Design" shadows. They are too heavy for this sophisticated aesthetic.
*   **Don't** use icons as primary navigation without labels. Editorial clarity requires the "written word."
*   **Don't** use pure black (#000000). Always use `on-surface` (#111111) to maintain a softer, premium ink-on-paper look.