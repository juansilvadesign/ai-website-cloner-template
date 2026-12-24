# SiteHeader Specification

## Overview
- **Target file:** `src/clones/zani-pilates/components/SiteHeader.astro` · **Styles:** `styles/sections/nav.css`
- **Screenshot:** `docs/design-references/zani-pilates/original-1440-full.png` (y 0–84)
- **Interaction model:** static (+ hover); absolute over the hero, NOT sticky

## DOM Structure
`header.zp-nav > .zp-wrap > a.zp-logo("Zani <i>Pilates</i>") + nav.zp-links[aria-label=Principal] > a×4 + a.zp-btn`

## Computed Styles (source values)
- `.zp-nav`: position absolute, inset `0 0 auto`, z-index 5, padding-top `env(safe-area-inset-top,0px)`.
- `.zp-nav .zp-wrap`: flex, align center, space-between, gap 24px, height 84px.
- `.zp-logo`: Fraunces 1.45rem (23.2px), no underline, nowrap; `i` teal `#1e8a7e`.
- `.zp-links`: flex, gap 28px, .88rem (14.08px), weight 500; links no underline, opacity .8.
- `.zp-btn`: inline-flex, gap .5em, bg teal, white, 700 .92rem, tracking .02em, padding `.95em 1.5em`, radius 999px.

## States & Behaviors
- Link hover: opacity .8 → 1 (instant). Button hover: bg → `#0f5f57`, `transition: background .2s`.

## Text Content (verbatim)
"Zani Pilates" · Aulas · Estúdio · Planos · Contato · "Aula experimental" (→ `#planos`).

## Assets
None.

## Responsive Behavior
- **≤760px:** `.zp-links` hidden; button padding `.75em 1.1em`, font .82rem.
