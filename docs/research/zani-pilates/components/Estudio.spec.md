# Estudio Specification

## Overview
- **Target file:** `src/clones/zani-pilates/components/Estudio.astro` · **Styles:** `styles/sections/estudio.css` (+ `.zp-ph` from aulas.css)
- **Screenshot:** `docs/design-references/zani-pilates/original-1440-full.png` (y 2447–3377)
- **Interaction model:** static

## DOM Structure
`section.zp-studio#estudio > .zp-wrap > .zp-gal(.zp-ph--wide + .zp-ph×2) + div > p.zp-eyebrow + h2>em + p[inline style] + ul.zp-list > li×4`

## Computed Styles (source values)
- `.zp-studio`: bg #fff. `.zp-wrap`: grid `1fr 1fr`, gap 56px, align center.
- `.zp-gal`: grid `1fr 1fr`, gap 14px; first `.zp-ph` spans `1/-1` with aspect 16/10; others 4/5, padding 14px.
- Lede inline: `color:var(--zp-mute); margin-top:20px` (bottom keeps the UA 1em).
- `.zp-list`: no bullets, padding 0, margin `28px 0 0`, grid gap 14px; `li` padding-left 28px, relative; `::before` 14×2px teal dash at left 0, top .6em.

## States & Behaviors
N/A.

## Text Content (verbatim)
Labels: Foto: sala do estúdio · Foto: aparelhos · Foto: instrutora. Eyebrow "O estúdio"; H2 "Pequeno de *propósito*"; "Uma sala clara, com janela pra rua e no máximo 3 alunos por horário. Dá tempo de corrigir cada movimento, e ninguém fica esperando aparelho." List: Reformer, cadillac, chair e barrel · Instrutora formada em fisioterapia · Reposição de aula combinada com antecedência · A 5 minutos da Av. Nonoai, com estacionamento na rua.

## Assets
None (striped placeholders).

## Responsive Behavior
- **≤960px:** one column, gallery above the copy.
