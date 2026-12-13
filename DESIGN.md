# CyberShield Design System (`DESIGN.md`)

## 1. Visual Identity & Creative Direction

CyberShield is designed as a **cinematic, scientific, space-inspired cybersecurity operations environment**:
- Atmospheric planetary horizons, restrained starfields, orbital telemetry paths, and hairline technical circuit connectors define the visual language.
- Structural monochromatic charcoal surfaces pair with high-legibility crisp white/silver typography and restrained violet (`#A8A0C8`) telemetry accents.
- Risk indicators retain unmistakable semantic colors (`#78B69A` low/clean, `#D9B16F` suspicious, `#D97878` high/malicious).

---

## 2. Monochromatic Space Palette

| Role | Token | Hex | Usage |
| :--- | :--- | :--- | :--- |
| Void Background | `space-void` | `#101114` | Primary deep-space canvas |
| Secondary Background | `space-deep` | `#17191D` | Inputs, inset telemetry bays, sidebar surface |
| Primary Panel | `space-panel` | `#1D2025` | Primary instrumentation panels & containers |
| Elevated Panel | `space-elevated` | `#24272D` | Assistant bubbles, dropdown popovers, active panels |
| Main Text | `space-text` | `#F2F2F3` | Primary headings & high-contrast body text |
| Secondary Text | `space-secondary` | `#A3A6AD` | Supporting descriptions & metadata |
| Muted Labels | `space-muted` | `#747982` | Technical indices, axis ticks, timestamps |
| Borders & Hairlines | `space-border` | `#343840` | 1px technical panel borders & connector traces |
| Primary Accent | `space-violet` | `#A8A0C8` | Orbital scan beam, focus rings, active markers (used sparingly) |
| Secondary Accent | `space-slateBlue` | `#8B9DB4` | Telemetry sub-metrics & vector trace highlights |
| Success | `space-success` | `#78B69A` | Clean / low-risk state & verified checks |
| Warning | `space-warning` | `#D9B16F` | Suspicious findings & verification prompts |
| Danger | `space-danger` | `#D97878` | High-risk / confirmed malicious alerts |

---

## 3. Typography Hierarchy

- **Manrope (`font-display`)**: Hero titles, opening sequence wordmark, page headings, and panel titles.
- **Inter (`font-sans`)**: Form labels, navigation items, prose explanations, scan summaries, and ShieldAI conversation messages.
- **IBM Plex Mono (`font-mono`)**: Scan IDs, SHA-256 digests, URL breakdown components, masked credentials, line/column references, telemetry timestamps, and small uppercase section codes (`SYS // 01`).

---

## 4. Emblem Placeholder (`CyberShieldLogo`)

All visible brand zones render `CyberShieldLogo`, a replaceable orbital-frame emblem placeholder designed so a custom vector SVG or `<img />` can be dropped into one slot without touching other pages.

---

## 5. Space Motion & Reduced-Motion Support

- `<MotionConfig reducedMotion="user">` wraps authenticated workspace routes, and `LandingPage` checks `useReducedMotion()` plus user reduced-motion preferences (`cfg_motion`).
- Restraint is prioritized: subtle orbital ring rotation, faint parallax, slow starfield drift, and smooth view transitions—never noisy continuous shake or glowing neon clutter.
