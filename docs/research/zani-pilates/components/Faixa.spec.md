# Faixa (stats band) Specification

## Overview
- **Target file:** `src/clones/zani-pilates/components/Faixa.astro` · **Styles:** `styles/sections/faixa.css`
- **Screenshot:** `docs/design-references/zani-pilates/original-1440-full.png` (y 900–1045)
- **Interaction model:** static

## DOM Structure
`div.zp-band > .zp-wrap > div×4 > strong + span`

## Computed Styles (source values)
- `.zp-band`: bg `#0f1a19`, color `#e9efed`, padding-block 34px.
- `.zp-wrap`: grid, 4 × 1fr, gap 24px.
- `strong`: block, Fraunces 400 2rem, `#7fd3c8`. `span`: .85rem, opacity .75.
- Each `div` is a plain div; there are no `<p>` margins here.

## States & Behaviors
N/A (no hover, no motion).

## Text Content (verbatim)
até 3 / alunos por turma · 50 min / por aula, no aparelho · 6h às 21h / de segunda a sexta · Nonoai / Rua Dr. Ney Cabral, 30

## Assets
None.

## Responsive Behavior
- **≤960px:** 2 columns (246px tall at 768 and 390).
