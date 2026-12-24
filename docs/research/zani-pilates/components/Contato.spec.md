# Contato Specification

## Overview
- **Target file:** `src/clones/zani-pilates/components/Contato.astro` · **Styles:** `styles/sections/contato.css`
- **Screenshot:** `docs/design-references/zani-pilates/original-1440-full.png` (y 5225–6038)
- **Interaction model:** static (+ button hover)

## DOM Structure
`section.zp-contato#contato > .zp-wrap > div(p.zp-eyebrow[style=color:#7fd3c8] + h2>em + .zp-info > div×4 > small + text + a.zp-btn) + iframe.zp-map`

## Computed Styles (source values)
- `.zp-contato`: bg #0f1a19, color #e9efed. `.zp-wrap`: grid `1fr 1fr`, gap 56px. `h2 em` #7fd3c8.
- `.zp-info`: grid gap 22px, margin `32px 0`; `small` block, .72rem, tracking .14em, uppercase, opacity .6.
- `.zp-map`: border 0, 100%×100%, min-height 340px, radius 18px, `filter:grayscale(.6)`.

## States & Behaviors
- Button hover bg → #0f5f57. The map iframe is `loading="lazy"`.

## Text Content (verbatim)
Eyebrow "Contato"; H2 "Agende sua *aula experimental*". Endereço: Rua Dr. Ney Cabral, 30, sala 201 / Nonoai, Porto Alegre, RS. Horário: Segunda a sexta, das 6h às 21h / Sábado, das 8h às 12h. WhatsApp: (51) 99999-0000. Instagram: @pilateszani. CTA "Chamar no WhatsApp →" (`waLink(msg.hello)`). Iframe title "Mapa da Zani Pilates no Nonoai", src `https://www.google.com/maps?q=Zani+Pilates,+Rua+Dr.+Ney+Cabral,+30,+Porto+Alegre&output=embed`.

## Assets
External Google Maps embed only.

## Responsive Behavior
- **≤960px:** 1 column; the map sits below at its 340px min-height.
