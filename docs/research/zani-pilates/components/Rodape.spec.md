# Rodape (footer + WhatsApp FAB) Specification

## Overview
- **Target file:** `src/clones/zani-pilates/components/Rodape.astro` · **Styles:** `styles/sections/contato.css` (the original groups foot + FAB there)
- **Screenshot:** `docs/design-references/zani-pilates/original-1440-full.png` (y 6038–6115; FAB bottom-right of the viewport)
- **Interaction model:** static; the FAB is fixed

## DOM Structure
`footer.zp-foot > .zp-wrap > span×2` + `a.zp-wa[aria-label="Falar no WhatsApp"] > svg(30×30, fill #fff)`

## Computed Styles (source values)
- `.zp-foot`: padding-block 28px, .8rem, muted; `.zp-wrap` flex, space-between, gap 16px, wrap.
- `.zp-wa`: fixed, right 18px, bottom `calc(18px + env(safe-area-inset-bottom,0px))`, z 9, 58×58, radius 50%, bg #25d366, grid place-items center, shadow `0 8px 24px rgba(0,0,0,.18)`.

## States & Behaviors
N/A (no hover style on the FAB).

## Text Content (verbatim)
"© 2026 Zani Pilates · Pilates no Nonoai, Porto Alegre" · "Site por OnTheTop Media".

## Assets
Inline WhatsApp glyph SVG (single path, verbatim in the component).

## Responsive Behavior
- Narrow widths: the two spans wrap onto two lines (113px tall @390).
