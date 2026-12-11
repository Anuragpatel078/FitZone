---
name: "FITZONE — Athletic Performance"
description: "High-contrast dark athletic design system pairing deep black and charcoal surfaces with precision neon lime accents and bold geometric sans-serif typography."
---

## Overview

FITZONE is a high-performance athletic club built for disciplined training, measurable progress, and an unapologetically focused environment. The interface embodies **High-Contrast / Bold** athletic modernism: deep obsidian surfaces recede to let realistic photography and crisp white typography command attention, while electric neon lime is reserved strictly for primary calls to action, active plan highlights, and key performance indicators.

The design rejects soft, rounded SaaS tropes in favor of architectural precision—sharp rectangular framing, deliberate 1px structural hairlines, generous negative space, and an asymmetric editorial rhythm.

## Colors

The palette preserves FITZONE's exact brand colors: deep black (`#0B0D0B`) as the primary canvas, charcoal (`#151815`) for elevated training zones and membership tiers, neon lime (`#C8F31D`) for high-conversion actions, crisp white (`#FFFFFF`) for primary typography, and muted gray (`#AAACA7`) for secondary metadata. Companion tonal steps are derived from the neutral and lime spreads to ensure every text-to-surface pair exceeds WCAG AA contrast.

- **Neon Lime (`primary` / `neon-lime`):** Used selectively for primary CTAs (`Join Now`, `Select Plan`, `Join FITZONE`), popular plan indicators, and active states. Always paired with `#0B0D0B` text (`on-primary`).
- **Deep Black (`surface` / `deep-black`):** Primary page background (`#0B0D0B`) that eliminates glare and frames photography.
- **Charcoal (`surface-container` / `charcoal`):** Elevated section and card surfaces (`#151815`) with stepped container tiers (`#191C19`, `#2E312E`) for subtle depth without heavy shadows.

```yaml
colors:
  deep-black: "#0B0D0B"
  charcoal: "#151815"
  neon-lime: "#C8F31D"
  on-neon-lime: "#0B0D0B"
  muted-gray: "#AAACA7"
  primary: "#C8F31D"
  on-primary: "#0B0D0B"
  primary-hover: "#DCFF65"
  on-primary-hover: "#0B0D0B"
  surface: "#0B0D0B"
  on-surface: "#FFFFFF"
  surface-container-low: "#121512"
  surface-container: "#151815"
  surface-container-high: "#191C19"
  surface-container-highest: "#2E312E"
  on-surface-variant: "#AAACA7"
  outline: "#454844"
  outline-variant: "#2E312E"
  error: "#FF5449"
  on-error: "#0B0D0B"
```

## Typography

FITZONE pairs **Alatsi**—a bold, geometric sans-serif with athletic tension and tight tracking—for display headlines and section titles, with **Instrument Sans** for clean, high-legibility body copy, plan benefits, and navigation. **Source Code Pro** is reserved for tabular metrics, pricing figures, and micro-labels.

```yaml
typography:
  display-xl:
    fontFamily: "Alatsi"
    fontSize: 72px
    fontWeight: 400
    lineHeight: 74px
    letterSpacing: -1.5px
  display-xl-mobile:
    fontFamily: "Alatsi"
    fontSize: 32px
    fontWeight: 400
    lineHeight: 36px
    letterSpacing: -0.5px
  display-lg:
    fontFamily: "Alatsi"
    fontSize: 52px
    fontWeight: 400
    lineHeight: 56px
    letterSpacing: -1px
  display-lg-mobile:
    fontFamily: "Alatsi"
    fontSize: 30px
    fontWeight: 400
    lineHeight: 34px
    letterSpacing: -0.5px
  headline-lg:
    fontFamily: "Alatsi"
    fontSize: 36px
    fontWeight: 400
    lineHeight: 42px
    letterSpacing: -0.5px
  headline-lg-mobile:
    fontFamily: "Alatsi"
    fontSize: 26px
    fontWeight: 400
    lineHeight: 32px
    letterSpacing: -0.25px
  headline-md:
    fontFamily: "Alatsi"
    fontSize: 24px
    fontWeight: 400
    lineHeight: 30px
    letterSpacing: -0.25px
  title-lg:
    fontFamily: "Instrument Sans"
    fontSize: 20px
    fontWeight: 600
    lineHeight: 28px
    letterSpacing: -0.2px
  title-md:
    fontFamily: "Instrument Sans"
    fontSize: 16px
    fontWeight: 600
    lineHeight: 24px
    letterSpacing: 0px
  body-lg:
    fontFamily: "Instrument Sans"
    fontSize: 18px
    fontWeight: 400
    lineHeight: 28px
    letterSpacing: 0px
  body-md:
    fontFamily: "Instrument Sans"
    fontSize: 15px
    fontWeight: 400
    lineHeight: 24px
    letterSpacing: 0px
  label-lg:
    fontFamily: "Instrument Sans"
    fontSize: 14px
    fontWeight: 600
    lineHeight: 20px
    letterSpacing: 0.4px
  label-sm:
    fontFamily: "Source Code Pro"
    fontSize: 12px
    fontWeight: 600
    lineHeight: 16px
    letterSpacing: 1.2px
  metric-lg:
    fontFamily: "Alatsi"
    fontSize: 44px
    fontWeight: 400
    lineHeight: 48px
    letterSpacing: -0.5px
  metric-lg-mobile:
    fontFamily: "Alatsi"
    fontSize: 32px
    fontWeight: 400
    lineHeight: 36px
    letterSpacing: -0.25px
```

## Layout & Spacing

The layout uses a **Fixed-Max-Width 12-Column Grid** (`max-w-[1280px]` centered) on desktop with generous vertical section rhythm (`96px` between major sections) and collapses cleanly to a single-column or 2-column fluid grid on mobile (`20px` horizontal page margin). All spacing adheres to a strict 4px/8px base step.

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 16px
  gutter-lg: 24px
  gutter-xl: 32px
  section-sm: 48px
  section-lg: 96px
  page-margin: 24px
```

## Elevation & Depth

Depth is achieved through **Tonal Layers and Crisp Hairline Borders**, never drop shadows or blur-heavy glassmorphism. The base canvas (`#0B0D0B`) steps upward to charcoal (`#151815`) and elevated charcoal (`#191C19`), separated by 1px `outline-variant` (`#2E312E`) borders. Highlighted elements—such as the most popular membership tier—use a crisp 1px `primary` (`#C8F31D`) border rather than glowing halos.

## Shapes

FITZONE uses **Architectural Sharpness**. Cards, buttons, and media frames avoid excessive rounding, favoring tight 2px–6px corners that feel engineered and athletic. Circular radii (`full`) are restricted strictly to member avatar thumbnails and rating indicators.

```yaml
rounded:
  none: 0px
  sm: 2px
  DEFAULT: 4px
  md: 6px
  full: 9999px
```

## Motion & Micro-interaction

Motion is crisp, immediate, and mechanical. Interactive controls respond within `120ms` using `transform` and `color` transitions only. Media frames scale subtly on hover (`scale-105` inside `overflow-hidden`) without shifting surrounding layout geometry.

```yaml
motion:
  state-change:
    duration: 120ms
    delay: 0ms
    timingFunction: ease-out
  media-zoom:
    duration: 350ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  drawer-slide:
    duration: 240ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
```

## Voice & Content Strategy

- **Tone of voice:** Direct, disciplined, motivating, and grounded. Write like a world-class strength coach: concise statements, active verbs, zero fluff.
- **Capitalisation:** Display headlines and key CTAs use impactful uppercase (`BUILD YOUR STRONGEST SELF.`, `TRANSFORM YOUR LIMITS.`); navigation, card titles, and body copy use clean Title Case or Sentence case.
- **Terminology:** Use "Members", "Coaches" or "Trainers", "Zones", and "Plans". Avoid generic wellness clichés ("synergy", "elevate", "unlock your potential").
- **Button labels:** Action-oriented verb phrases (`Join Now`, `Explore Memberships`, `Select Plan`, `Join FITZONE`).
- **Numbers:** Pricing, member counts, and equipment stats use `tabular-nums` for crisp alignment.

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Badge** → `@components/badge.html` — `badge-numeric`, `badge-dot`
- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Typography** → `@components/typography.html` — `typography-display`, `typography-body`, `typography-label`
