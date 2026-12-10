---
name: "FITZONE Athletic Performance System"
description: "High-contrast dark athletic design system for FITZONE, pairing obsidian surfaces and neon lime green performance accents with bold uppercase grotesque typography."
---

## Overview

FITZONE is a premium gym membership and athletic performance platform built for committed lifters, athletes, and members who treat training as a discipline. The interface pairs deep obsidian surfaces (`#0B0B0D`, `#151518`, `#1C1C20`) with high-energy neon lime green accents (`#B4FF39`, `#C8FF6B`) and crisp white typography to create an unmistakable, high-contrast club aesthetic.

The visual language blends **High-Contrast / Bold** athletic editorial framing for marketing pages with **Modern SaaS** precision for member and admin dashboards. Every surface, card, and data table prioritizes legibility, generous negative space, and immediate actionability.

## Colors

The palette preserves FITZONE's dark-first obsidian canvas with neon lime green lighting and interactive highlights. Pure `#000000` is avoided on primary surfaces in favor of `#0B0B0D` and `#151518` to prevent text halation while maintaining dramatic depth.

- **Primary Background (`#0B0B0D`):** Deep obsidian canvas for full-bleed sections and page shells.
- **Secondary Background (`#151518`):** Elevated section bands, sidebars, and footer containers.
- **Card Background (`#1C1C20`):** Interactive pricing cards, trainer profiles, and dashboard widgets.
- **Primary Accent (`#B4FF39`):** High-visibility neon lime green for primary CTAs, active states, and key highlights.
- **Secondary Accent (`#C8FF6B`):** Hover and secondary highlight state for interactive neon lime elements.
- **Primary Text (`#FFFFFF`):** High-contrast headings and primary data values.
- **Secondary Text (`#A1A1AA`):** Supporting copy, metadata, and table labels.
- **Borders (`#303036`):** Crisp 1px structural dividers and card outlines.

```yaml
colors:
  primary-bg: "#0B0B0D"
  secondary-bg: "#151518"
  card-bg: "#1C1C20"
  primary-accent: "#B4FF39"
  on-primary-accent: "#000000"
  secondary-accent: "#C8FF6B"
  on-secondary-accent: "#000000"
  primary-text: "#FFFFFF"
  secondary-text: "#A1A1AA"
  border-subtle: "#303036"
  surface: "#0B0B0D"
  on-surface: "#FFFFFF"
  surface-container-low: "#151518"
  surface-container: "#1C1C20"
  surface-container-high: "#25252B"
  on-surface-variant: "#A1A1AA"
  outline: "#303036"
  outline-variant: "#47464A"
  primary: "#B4FF39"
  on-primary: "#000000"
  primary-container: "#1F2E00"
  on-primary-container: "#E2FFAD"
  success: "#22C55E"
  on-success: "#052E16"
  warning: "#F59E0B"
  on-warning: "#451A03"
  error: "#FF5449"
  on-error: "#410002"
```

## Typography

FITZONE pairs **Mona Sans** for bold, athletic uppercase display and section headings with **Commissioner** for clean, legible body copy and **Reddit Mono** for tabular metrics, transaction IDs, and countdowns.

- Display and section headings use tight tracking and uppercase styling to reinforce athletic authority.
- Body copy stays at 14px–16px with generous 1.5x line height and `45–75ch` line lengths.
- Financial figures, membership days, and timestamps always carry `tabular-nums`.

```yaml
typography:
  display-xl:
    fontFamily: "Mona Sans"
    fontSize: 64px
    fontWeight: 800
    lineHeight: 68px
    letterSpacing: -1.5px
  display-xl-mobile:
    fontFamily: "Mona Sans"
    fontSize: 32px
    fontWeight: 800
    lineHeight: 36px
    letterSpacing: -0.5px
  display-lg:
    fontFamily: "Mona Sans"
    fontSize: 48px
    fontWeight: 800
    lineHeight: 52px
    letterSpacing: -1px
  display-lg-mobile:
    fontFamily: "Mona Sans"
    fontSize: 30px
    fontWeight: 800
    lineHeight: 34px
    letterSpacing: -0.5px
  headline-lg:
    fontFamily: "Mona Sans"
    fontSize: 32px
    fontWeight: 700
    lineHeight: 38px
    letterSpacing: -0.5px
  headline-md:
    fontFamily: "Mona Sans"
    fontSize: 24px
    fontWeight: 700
    lineHeight: 30px
    letterSpacing: -0.25px
  title-lg:
    fontFamily: "Mona Sans"
    fontSize: 20px
    fontWeight: 700
    lineHeight: 26px
    letterSpacing: 0px
  title-md:
    fontFamily: "Mona Sans"
    fontSize: 16px
    fontWeight: 600
    lineHeight: 22px
    letterSpacing: 0px
  body-lg:
    fontFamily: "Commissioner"
    fontSize: 18px
    fontWeight: 400
    lineHeight: 28px
    letterSpacing: 0px
  body-md:
    fontFamily: "Commissioner"
    fontSize: 15px
    fontWeight: 400
    lineHeight: 24px
    letterSpacing: 0px
  body-sm:
    fontFamily: "Commissioner"
    fontSize: 13px
    fontWeight: 400
    lineHeight: 20px
    letterSpacing: 0.1px
  label-lg:
    fontFamily: "Mona Sans"
    fontSize: 14px
    fontWeight: 700
    lineHeight: 18px
    letterSpacing: 0.8px
  label-md:
    fontFamily: "Mona Sans"
    fontSize: 12px
    fontWeight: 700
    lineHeight: 16px
    letterSpacing: 0.6px
  label-sm:
    fontFamily: "Mona Sans"
    fontSize: 11px
    fontWeight: 600
    lineHeight: 14px
    letterSpacing: 0.5px
  mono-md:
    fontFamily: "Reddit Mono"
    fontSize: 14px
    fontWeight: 500
    lineHeight: 20px
    letterSpacing: 0px
```

## Layout & Spacing

Marketing pages use a **Fixed-Max-Width Grid** (`max-w-7xl` / `1280px`–`1440px` container) with a 12-column desktop grid, collapsing to 2 columns on tablet (`768px`) and 1 column on mobile (`375px`). Dashboard views pair a `260px` fixed sidebar on desktop with a fluid main workspace and a collapsible drawer on mobile.

All spacing adheres to an **8px base grid** (with a `4px` micro-step for compact badge and icon alignment).

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 16px
  gutter-lg: 24px
  gutter-xl: 32px
  section-sm: 48px
  section-lg: 80px
  page-margin: 24px
```

## Elevation & Depth

Depth is communicated through **Tonal Layers** paired with **Crisp 1px Outlines** (`#303036`), rather than heavy drop shadows.

- Base canvas sits at `#0B0B0D` (`primary-bg`).
- Recessed or alternating bands step up to `#151518` (`secondary-bg`).
- Interactive cards, modals, and pricing tiers sit at `#1C1C20` (`card-bg`) with a `1px solid #303036` border.
- Featured or active cards (such as the recommended Half-Year Membership) use a `#FF3333` (`primary-accent`) border highlight without neon glow blobs.

## Shapes

FITZONE uses **sharp, athletic geometry** with controlled corner radii—never overly bubbly or pill-heavy on structural containers.

```yaml
rounded:
  none: 0px
  sm: 4px
  DEFAULT: 6px
  md: 8px
  lg: 12px
  xl: 16px
  full: 9999px
```

## Motion & Micro-interaction

Motion is crisp, decisive, and mechanical. Interactive controls respond immediately; drawers and modals decelerate cleanly into place. Animate `transform`, `opacity`, and `color` only.

```yaml
motion:
  state-change:
    duration: 120ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 240ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-exit:
    duration: 160ms
    delay: 0ms
    timingFunction: cubic-bezier(0.3, 0, 1, 1)
```

## Voice & Content Strategy

- **Tone of voice:** Direct, disciplined, motivating, and grounded. Speak like an elite strength coach—concise and outcome-driven, never hype-filled or generic.
- **Capitalisation:** Uppercase for primary display headlines, section titles, and primary CTA buttons (`JOIN FITZONE`, `EXPLORE MEMBERSHIPS`); sentence case for body copy, form labels, and table cells.
- **Button and action labels:** Verb-led and specific (`Join Now`, `View Trainer`, `Proceed to Payment`, `Renew Membership`, `Activate Account`).
- **Numbers & currency:** Always use `tabular-nums` for pricing, member counts, dates, and transaction IDs.

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Badge** → `@components/badge.html` — `badge-numeric`, `badge-dot`
- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Input Field** → `@components/input-field.html` — `input-field-text`, `input-field-icon`
- **Typography** → `@components/typography.html` — `typography-display`, `typography-body`, `typography-label`
