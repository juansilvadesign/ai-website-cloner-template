# GrauStage Specification

## Overview
- **Target file:** `src/clones/grau-otica/components/GrauStage.astro` (+ `body.html`)
- **Screenshot:** `docs/design-references/grau-otica/desktop-y0000.png`, `qa/original-*`
- **Interaction model:** scroll-driven (Lenis + three.js), anchor links, form

## DOM Structure
Original `<body>` verbatim from https://grau-otica-ashy.vercel.app/ (fetched 2026-11-28), with `/img/`, `/fonts/`, `/assets/` prefixed `/clones/grau-otica/`. See PAGE_TOPOLOGY.md for the layer map.

## Computed Styles
Owned by the vendored `index-DnPMahds.css` (not re-authored). Key measured values at 1440x900: nav padding 0 63.36px, wordmark 28px/700/-0.98px; hero CTA 44px tall, 1px #f1f1ef border, radius 999px, padding 0 34px, 15px/500; `#agendar h2` 72px/900, lh 68.4px, ls -3.24px; labels 12.5px #8d8d88; inputs 18px, padding 8px 0 10px; submit 54px, padding 0 40px; footer 14px, padding-top 34px.

## States & Behaviors
See BEHAVIORS.md. Field error: underline + label #ff7a5c, `refoca` .5s var(--ease-foco).

## Assets
`public/clones/grau-otica/img/{dia-1-exame,dia-3-medida,dia-5-bancada,dia-7-entrega,lente-simples,lente-multifocal,lente-antirreflexo,praia,tartaruga}.webp`; fonts `satoshi-{regular,medium,bold,black}.woff2`, `assets/Optiker-K-BHdLab26.woff2`; `seo/favicon.svg`.

## Text Content (verbatim)
Tudo em foco · Quadrada · Gatinho · Aviador · Redonda · Visão simples — Uma distância só, nítida de borda a borda. · Multifocal — Longe, meio e perto na mesma lente. · Antirreflexo — Sem reflexo na tela nem no farol. · Lente fina — Grau alto sem fundo de garrafa. · Sol com grau. · Sem brilho na água. · Prontos em até 7 dias. · Óculos prontos em até 7 dias. · Agendar exame · 20/20 · Agende seu exame · Escolha o dia e o período. A gente confirma pelo WhatsApp. · Nome · WhatsApp · Dia: Seg Ter Qua Qui Sex Sáb · Período: Manhã Tarde · Rua das Acácias, 120 · Seg a sex, 9h às 19h · Sáb, 9h às 14h · Instagram · WhatsApp · © 2026 Grau Ótica · CNPJ 00.000.000/0001-00

## Responsive Behavior
Handled by the original CSS (fluid clamp/vw/vh sizing) and the bundle; verified at 1440 and 390 in QA.
