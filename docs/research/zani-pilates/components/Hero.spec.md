# Hero Specification

## Overview
- **Target file:** `src/clones/zani-pilates/components/Hero.astro` · **Styles:** `styles/sections/hero.css`
- **Screenshot:** `docs/design-references/zani-pilates/original-1440-full.png` (y 0–900)
- **Interaction model:** static (+ button hovers)

## DOM Structure
`section.zp-hero > picture(source mobile ≤760 + img srcset 1400w/2400w) + .zp-wrap > p.zp-word[aria-hidden] + .zp-hero-row > (.zp-hero-txt > span.zp-chip + h1 + .zp-ctas > a.zp-btn + a.zp-btn--ghost) + p.zp-next`

## Computed Styles (source values)
- `.zp-hero`: relative, min-height `min(100svh,900px)`, flex, align-items flex-end, overflow hidden, padding 0.
- `picture, picture img`: absolute, inset 0, 100%×100%, object-fit cover, object-position `70% 50%`; img `filter:saturate(.85)`.
- `::after`: absolute wash `linear-gradient(180deg, rgba(245,243,238,.55) 0%, rgba(245,243,238,0) 22%, rgba(245,243,238,0) 60%, rgba(245,243,238,.92) 100%)`.
- `.zp-wrap`: relative, z 2, width 100%, padding-bottom 48px.
- `.zp-word`: Fraunces 600, `clamp(7rem,24vw,22rem)` (345.6px @1440), line-height .8, tracking -.05em, teal, margin `0 0 .12em -.05em`, `mix-blend-mode:multiply`.
- `.zp-hero-row`: flex, space-between, align flex-end, gap 32px, wrap. `.zp-hero-txt` max-width 440px.
- `h1`: Manrope 500 1.05rem / 1.55, ink; `b` 700.
- `.zp-chip`: inline-flex, gap .5em, bg `rgba(255,255,255,.75)`, `backdrop-filter:blur(6px)`, radius 999px, padding `.45em 1em`, .8rem, margin-bottom 18px; `b` teal.
- `.zp-ctas`: flex, gap 12px, wrap, margin-top 22px.
- `.zp-btn--ghost`: transparent, ink text, `1.5px solid` ink.
- `.zp-next`: right-aligned, .82rem, muted; `b` block, ink, .95rem.

## States & Behaviors
- Solid button hover bg → `#0f5f57`; ghost hover → ink bg + white text; `transition: background .2s`.

## Text Content (verbatim)
Wordmark "Zani". Chip "★ 4,6 no Google · 19 avaliações". H1 "**Pilates em aparelho no Nonoai, zona sul de Porto Alegre.** Turmas de até 3 alunos, com uma instrutora que conhece o seu corpo e o seu histórico." CTAs "Agendar aula experimental →" (WhatsApp) · "Ver planos" (#planos). Next "Próxima turma com vaga / **Amanhã · 7h · 1 vaga**". Alt: "Aluna fazendo alongamento lateral no cadillac do estúdio de pilates Zani Pilates, no Nonoai, Porto Alegre".

## Assets
`public/clones/zani-pilates/img/pilates-porto-alegre-nonoai.webp` (2400×1340), `…-1400.webp` (1400×782), `…-mobile.webp` (900×1125). Single image layer + CSS gradient overlay.

## Responsive Behavior
- **≤760px:** hero block, min-height 0; picture relative/block; img relative, height auto, aspect 4/5; `::after` hidden; wrap padding-bottom 40px; wordmark 34vw, margin-top -.42em (overlaps photo); `.zp-next` left-aligned. Height 990px @390.
