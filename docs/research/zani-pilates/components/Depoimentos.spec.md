# Depoimentos Specification

## Overview
- **Target file:** `src/clones/zani-pilates/components/Depoimentos.astro` · **Styles:** `styles/sections/depoimentos.css`
- **Screenshot:** `docs/design-references/zani-pilates/original-1440-full.png` (y 4184–4587)
- **Interaction model:** static

## DOM Structure
`section[style=padding-top:0] > .zp-wrap > .zp-head + .zp-deps > .zp-dep×3 > p + span`

## Computed Styles (source values)
- `.zp-deps`: grid 3 × 1fr, gap 20px. `.zp-dep`: `1.5px dashed #dcd8cf`, radius 18px, padding 28px.
- `p`: Fraunces 1.15rem / 1.45, margin `0 0 18px`. `span`: .82rem muted.

## States & Behaviors
N/A.

## Text Content (verbatim)
Eyebrow "Alunas"; H2 "Quem já *treina aqui*". Three cards, each "“Depoimento real de aluna, puxado das avaliações do Google.”" with "Nome da aluna · aluna desde 2024 / 2023 / 2025". **These are the original's own placeholders**: a re-skin must replace them with real, attributable reviews.

## Assets
None.

## Responsive Behavior
- **≤960px:** 1 column.
