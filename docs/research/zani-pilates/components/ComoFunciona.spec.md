# ComoFunciona Specification

## Overview
- **Target file:** `src/clones/zani-pilates/components/ComoFunciona.astro` · **Styles:** `styles/sections/como-funciona.css`
- **Screenshot:** `docs/design-references/zani-pilates/original-1440-full.png` (y 2009–2447)
- **Interaction model:** static

## DOM Structure
`section[style=padding-top:0] > .zp-wrap > .zp-head > div > p.zp-eyebrow + h2>em` + `.zp-steps > .zp-step×4 > b + h3 + p`

## Computed Styles (source values)
- `.zp-steps`: grid 4 × 1fr, gap 0, border-top `1px solid #dcd8cf`.
- `.zp-step`: padding `28px 24px 0 0`, border-right 1px line, margin-right 24px; last child no border/margin.
- `b`: Fraunces 400 3rem, teal, line-height 1. `h3`: 1.3rem, margin `14px 0 8px`. `p`: .9rem muted, margin 0.

## States & Behaviors
N/A.

## Text Content (verbatim)
Eyebrow "Como funciona"; H2 "Da primeira aula *à rotina*". 01 Conversa: "Você conta seu objetivo, rotina e histórico de dor ou lesão pelo WhatsApp." · 02 Aula experimental: "Uma aula gratuita no aparelho, com avaliação postural antes de começar." · 03 Plano e horário: "Escolhe quantas vezes por semana e fixa o horário da sua turma." · 04 Reavaliação: "A cada 3 meses, nova avaliação pra medir o que mudou e ajustar a aula."

## Assets
None.

## Responsive Behavior
- **≤960px:** 2 columns, row-gap 32px; step 2 loses its right border and margin.
- **≤760px:** 1 column; no side rules; each step gets border-bottom 1px and padding-bottom 24px.
