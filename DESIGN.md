# CyberShield Design System (`DESIGN.md`)

## 1. Visual Identity & Creative Direction

CyberShield uses a **warm, approachable, illustrated cybersecurity visual identity**. Rather than dark neon dashboards or generic SaaS templates, the interface pairs calm warm-ivory reading surfaces with structured geometric vector illustrations, tactile cards, and purposeful status accents.

- **Public Landing Experience**: Expressive, welcoming, and explanatory — combining custom vector scenes, pointer-responsive emblem depth, and varied editorial section layouts.
- **Authenticated Workspace**: Organized, calm, high-contrast, and trustworthy — built for inspecting URLs, messages, QR codes, files, passwords, and secrets without visual clutter.

---

## 2. Colour System & Tokens

### Light Theme (Primary Default)

| Token | CSS Variable | Hex | Usage |
| :--- | :--- | :--- | :--- |
| Primary Background | `--cs-bg` | `#F7F5EF` | Warm ivory canvas background |
| Card Surface | `--cs-surface` | `#FFFFFF` | Primary cards, panels, modals, chat panel |
| Secondary Surface | `--cs-surface-alt` | `#EFECE3` | Subtle inset containers & input wells |
| Accent Surface | `--cs-lavender` | `#E8E5F7` | Pale lavender secondary highlights & badges |
| Border | `--cs-border` | `#E2DDD0` | Tactile crisp borders |
| Primary Text | `--cs-ink` | `#202735` | Deep ink headings and primary copy |
| Secondary Text | `--cs-ink-muted` | `#525C6E` | Supporting descriptions & metadata |
| Brand Blue | `--cs-cobalt` | `#356AE6` | Primary buttons, active links, shield crest |
| Positive Security Accent | `--cs-teal` | `#55B8A5` | Verified local checks, clean states, secondary highlights |
| Attention Accent | `--cs-coral` | `#F18B72` | High-risk warnings, urgent cues, expressive accents |

### Coherent Dark Theme

| Token | CSS Variable | Hex | Usage |
| :--- | :--- | :--- | :--- |
| Primary Background | `--cs-bg` | `#161A23` | Warm charcoal-slate canvas (non-neon) |
| Card Surface | `--cs-surface` | `#1E2431` | Elevated surface panels |
| Secondary Surface | `--cs-surface-alt` | `#252C3B` | Inset regions & code blocks |
| Accent Surface | `--cs-lavender` | `#2A2C42` | Muted lavender-slate highlights |
| Border | `--cs-border` | `#30384A` | Subtle structural borders |
| Primary Text | `--cs-ink` | `#F4F1EA` | Warm off-white text |
| Secondary Text | `--cs-ink-muted` | `#A7B0C2` | Secondary metadata |
| Brand Blue | `--cs-cobalt` | `#5A87F2` | Primary interactive blue |
| Positive Security Accent | `--cs-teal` | `#5EC5B2` | Clean & verified status |
| Attention Accent | `--cs-coral` | `#F3967E` | Elevated threat attention |

### Semantic Risk Mapping

- **No obvious risk detected / Low risk**: Soft Teal (`#55B8A5` / `#1D6E60` text on `#EDF8F5`)
- **Suspicious**: Warm Amber (`#D97706` / `#92400E` text on `#FEF7E6`)
- **High risk / Confirmed malicious**: Warm Coral / Crimson (`#F18B72` / `#9F2D1C` text on `#FDF0EC`)
- **Inconclusive / Analysis failed**: Neutral Slate (`#525C6E` on `#EFECE3`)

---

## 3. Typography

- **Display & Headings**: `Plus Jakarta Sans` (`font-display`) — geometric warmth with clean letterforms (`-0.02em` tracking on display headlines).
- **Body & UI**: `Plus Jakarta Sans` / `Inter` (`font-sans`) — clear legibility across dense findings and forms.
- **Technical Evidence**: `JetBrains Mono` (`font-mono`) — URLs, SHA-256 digests, masked secrets, and line/column locations.

---

## 4. Brand Emblem

The CyberShield emblem (`CyberShieldLogo`) features:
- A balanced bevelled shield silhouette in **Cobalt (`#356AE6`)** with **Pale Lavender (`#E8E5F7`)** and **Soft Teal (`#55B8A5`)** faceted depth.
- A distinctive central **faceted keyhole-beacon** mark representing inspection and protection.
- Automatic adaptation for light/dark surfaces and a simplified vector favicon (`public/favicon.svg`).

---

## 5. Motion Principles

- Powered by **Framer Motion** with `<MotionConfig reducedMotion="user">`.
- Purposeful transitions only:
  - 2-second dimensional brand introduction with pointer parallax and zoom-out reveal (once per browser session).
  - Coordinated scroll-reveal sections on the public landing page.
  - Smooth collapsible sidebar width transition (`256px` ↔ `76px`).
  - Floating ShieldAI chat drawer slide/scale reveal and workflow step progression.
- Full support for `prefers-reduced-motion` and user reduced-motion toggle.
