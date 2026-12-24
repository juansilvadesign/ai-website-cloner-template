# Planos Specification

## Overview
- **Target file:** `src/clones/zani-pilates/components/Planos.astro` · **Styles:** `styles/sections/planos.css`
- **Screenshot:** `docs/design-references/zani-pilates/original-1440-full.png` (y 3377–4184)
- **Interaction model:** static (+ button hovers)

## DOM Structure
`section#planos > .zp-wrap > .zp-head + .zp-planos > .zp-plano×3 (h3 + .zp-preco>small + ul>li + a.zp-btn[--ghost]) + .zp-exp > div(h3+p) + a.zp-btn`

## Computed Styles (source values)
- `.zp-planos`: grid 3 × 1fr, gap 20px.
- `.zp-plano`: white, radius 18px, padding `32px 28px`, flex column, gap 14px, border `1.5px solid transparent`.
- `.zp-plano--top`: border teal, relative; `::before` content "Mais escolhido", absolute top -12px left 28px, teal bg, white, .7rem 700, tracking .1em, uppercase, padding `.35em .9em`, radius 999px.
- `h3` 1.5rem. `.zp-preco` Fraunces 2.8rem/1; `small` Manrope .85rem muted.
- `ul`: margin 0, padding-left 1.1em, muted, .9rem, flex 1 (pushes buttons to the bottom).
- `.zp-exp`: margin-top 28px, bg #0f1a19, #e9efed, radius 18px, padding `28px 32px`, flex space-between, align center, gap 24px, wrap; `h3` 1.6rem; `p` margin `4px 0 0`, opacity .75, .92rem.

## States & Behaviors
- Ghost buttons: hover → ink bg / white text; solid: hover → #0f5f57; `transition: background .2s`.

## Text Content (verbatim)
Eyebrow "Planos"; H2 "Escolha a *frequência*"; lede "Valores mensais. Todos os planos incluem avaliação e reavaliação trimestral."
1x por semana · R$ 240/mês · 4 aulas no mês · Horário fixo · "Quero esse" (ghost).
2x por semana (featured) · R$ 380/mês · 8 aulas no mês · Horários fixos · 1 reposição por mês · "Quero esse" (solid).
3x por semana · R$ 490/mês · 12 aulas no mês · Horários fixos · 2 reposições por mês · "Quero esse" (ghost).
Banner: "Primeira aula é por nossa conta" / "Aula experimental gratuita, com avaliação postural. Sem compromisso." / "Agendar pelo WhatsApp →".
Hrefs: `waLink(msg.plan1|plan2|plan3|trial)`.

## Assets
None.

## Responsive Behavior
- **≤960px:** plans stack to 1 column; the banner wraps (button below the text).
