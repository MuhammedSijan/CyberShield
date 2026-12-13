# CyberShield Design System (`DESIGN.md`)

## 1. Visual Identity & Creative Direction

CyberShield uses a **calm, structured, fixed light-theme visual identity** designed for clarity, readability, and trustworthy security inspection. Dominant crisp white surfaces sit on an ultra-light sage-ivory canvas with restrained forest-green accents, deep charcoal headings, and clear semantic risk indicators.

- **Single Fixed Light Theme**: Dark mode and theme toggles are omitted in this phase so every surface, report, form, dropdown, and chat panel maintains consistent high-contrast legibility.
- **No Unnecessary Decoration**: Avoid neon glows, dark panels, heavy gradients, floating glass overlays, or redundant visual clutter.

---

## 2. Colour System & Tokens

| Purpose | Tailwind Token | CSS Variable | Hex | Usage |
| :--- | :--- | :--- | :--- | :--- |
| Main Background | `cs-bg` | `--cs-bg` | `#F8FAF8` | Primary page canvas |
| Primary Surface | `cs-surface` | `--cs-surface` | `#FFFFFF` | Cards, forms, modals, dropdowns, ShieldAI panel |
| Secondary Surface | `cs-surfaceAlt` | `--cs-surface-alt` | `#F0F5F0` | Inset containers, wells, subtle dividers |
| Brand Green | `cs-green` / `primary` | `--cs-green` | `#477B60` | Primary CTAs, active indicators, focus rings |
| Brand Green Hover | `cs-greenHover` | `--cs-green-hover` | `#3A664F` | Hover state for primary buttons |
| Soft Green | `cs-softGreen` | `--cs-soft-green` | `#DDECE1` | Active badges, soft borders, borders on tinted sections |
| Light Green Tint | `cs-lightGreen` | `--cs-light-green` | `#EFF6F0` | Hero highlights, assistant chat bubbles, info banners |
| Border | `cs-border` | `--cs-border` | `#E3E9E3` | Structural lines and card borders |
| Primary Text | `cs-ink` | `--cs-ink` | `#202A24` | Headings and body text |
| Secondary Text | `cs-inkMuted` | `--cs-ink-muted` | `#68736C` | Supporting copy, timestamps, labels |
| Success | `cs-success` | `--cs-success` | `#31845B` | Low / no obvious risk detected |
| Warning | `cs-warning` | `--cs-warning` | `#C58A35` | Suspicious findings & verification prompts |
| Danger | `cs-danger` | `--cs-danger` | `#D65C5C` | High-risk / confirmed malicious alerts |
| Information | `cs-info` | `--cs-info` | `#477B9E` | Informational guidance & neutral indicators |

---

## 3. Typography

- **Primary Headings (`Manrope`, `font-display`)**: Page titles (`30–36px`), section headings (`21–24px`), card headings (`16–18px`), hero titles.
- **Interface & Body (`Inter`, `font-sans`)**: Paragraphs (`14–16px`), supporting metadata (`12–14px`), form inputs, navigation, buttons (`14px`), tables, reports, dashboard stats, and chat messages.
- **Technical Evidence (`JetBrains Mono`, `font-mono`)**: Reserved strictly for URLs under inspection, SHA-256 hashes, code snippets, masked secrets, and line/column locations.

---

## 4. Logo Placeholder (`CyberShieldLogo`)

All visible brand surfaces (landing navigation, hero, sidebar, header, auth pages, loading screen, footer, and ShieldAI) render a single shared `CyberShieldLogo` component containing an explicitly marked neutral emblem placeholder slot alongside the readable `CyberShield` wordmark. The final custom emblem can later be dropped into `src/components/common/CyberShieldLogo.tsx` without touching individual pages.

---

## 5. Interactive & Chat Design Standards

- **Opaque Surfaces**: Modals, custom dropdowns (`SelectMenu`), user menu popovers, and the ShieldAI floating chat panel use opaque white (`#FFFFFF`) backgrounds, crisp `#E3E9E3` borders, and subtle shadows so background content never interferes with readability.
- **Accessible Controls**: Custom dropdowns support keyboard navigation (`ArrowUp`, `ArrowDown`, `Enter`, `Escape`), outside-click dismissal, and `z-50` layering. ShieldAI supports `Enter` to send and `Shift + Enter` for line breaks.
