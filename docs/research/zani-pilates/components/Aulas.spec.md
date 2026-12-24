# Aulas Specification

## Overview
- **Target file:** `src/clones/zani-pilates/components/Aulas.astro` · **Styles:** `styles/sections/aulas.css`
- **Screenshot:** `docs/design-references/zani-pilates/original-1440-full.png` (y 1045–2009)
- **Interaction model:** static

## DOM Structure
`section#aulas > .zp-wrap > .zp-head(div > p.zp-eyebrow + h2 > em; p lede) + .zp-aulas > article.zp-aula×4 > (.zp-ph > span) + div > h3 + p`

## Computed Styles (source values)
- Section padding `clamp(64px,10vw,120px)`. h2 Fraunces 400 `clamp(2rem,4.6vw,3.6rem)` / 1.05, tracking -.02em; `em` teal italic.
- `.zp-eyebrow`: .75rem 700, tracking .16em, uppercase, teal (UA `p` margins 1em kept).
- `.zp-head`: flex, space-between, align flex-end, gap 32px, wrap, margin-bottom 48px; `p` max-width 420px, muted, margin 0.
- `.zp-aulas`: grid 4 × 1fr, gap 20px. `.zp-aula`: white, radius 18px, overflow hidden, flex column.
- `.zp-aula div` padding `20px 22px 26px`; h3 1.45rem, margin `0 0 8px`; p .9rem muted, margin 0.
- `.zp-ph`: relative, aspect 4/5, `background:#e4e0d6 repeating-linear-gradient(135deg, transparent 0 14px, rgba(20,33,31,.05) 14px 15px)`, flex, align flex-end, padding 14px; `span` .7rem 700, tracking .12em, uppercase, muted, bg `rgba(255,255,255,.8)`, padding `.4em .8em`, radius 6px.
- **Cascade quirk (kept):** the placeholder is itself a `div` inside `.zp-aula`, so `.zp-aula div` (0,1,1) beats `.zp-ph` (0,1,0): in these cards the placeholder computes `padding: 20px 22px 26px`, not 14px (the studio gallery placeholders do get 14px). Verified by computed style.

## States & Behaviors
N/A.

## Text Content (verbatim)
Eyebrow "Aulas"; H2 "Um pilates pra *cada momento*"; lede "Toda aluna começa com uma avaliação. A aula é montada a partir dela, não de uma ficha pronta." Cards: Foto: reformer / Pilates em aparelho / "Reformer, cadillac, chair e barrel. Força, mobilidade e postura no seu ritmo." · Foto: coluna / Pilates para dor nas costas / "Para quem sente lombar, cervical ou passa o dia sentado. Movimento sem impacto." · Foto: gestante / Pilates para gestantes / "Exercícios adaptados a cada trimestre, com liberação do obstetra." · Foto: aluna 60+ / Pilates 60+ / "Equilíbrio, força e autonomia pro dia a dia, com atenção redobrada."

## Assets
None: the photos are CSS-striped placeholders in the original too.

## Responsive Behavior
- **≤960px:** 2 columns. **≤760px:** 1 column.
