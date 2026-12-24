# Zani Pilates — Page Topology

- **Source:** <https://zani-pilates.vercel.app/> (single route, `lang="pt-BR"`, `noindex` sales preview)
- **Stack:** one static `index.html`, 21 KB, a hand-written inline `<style>` and **no JavaScript**
  (the only `<script>` is LocalBusiness JSON-LD). Assets: 3 hero WebP variants + Google Fonts.
- **Clone route:** `/zani-pilates/` → `src/pages/zani-pilates/index.astro`
- **Port strategy:** a verbatim port. The markup is split per section into `.astro` components, and
  the stylesheet is split at the original's own section comments into ordered global files
  (`temp/zani-tools/split-css.mjs` proves that concatenating them reproduces the sheet).

## Layers

| z | Element | Position | Notes |
|---|---|---|---|
| 9 | `.zp-wa` WhatsApp FAB | fixed, right 18 / bottom 18 + safe-area | Always visible |
| 5 | `.zp-nav` header | **absolute** over the hero (not sticky) | Scrolls away with the page |
| 2 | `.zp-hero .zp-wrap` | relative | Above the `::after` gradient wash |
| flow | everything else | static | `html{scroll-behavior:smooth}` for anchors |

## Sections (top → bottom) · geometry at 1440 / 768 / 390 (top/height px)

| # | Section | Component | 1440 | 768 | 390 | Model |
|---|---|---|---|---|---|---|
| 0 | Header | `SiteHeader.astro` | 0/84 | 0/84 | 0/84 | static + hover |
| 1 | Hero (photo + wordmark) | `Hero.astro` | 0/900 | 0/900 | 0/990 | static + hover |
| 2 | Stats band (dark) | `Faixa.astro` | 900/145 | 900/246 | 990/246 | static |
| 3 | Aulas `#aulas` | `Aulas.astro` | 1045/964 | 1146/1485 | 1236/2639 | static |
| 4 | Como funciona | `ComoFunciona.astro` | 2009/438 | 2631/547 | 3875/1061 | static |
| 5 | O estúdio `#estudio` (white) | `Estudio.astro` | 2447/930 | 3178/1439 | 4936/1039 | static |
| 6 | Planos `#planos` + free-class banner | `Planos.astro` | 3377/807 | 4616/1472 | 5976/1493 | static + hover |
| 7 | Alunas (testimonials) | `Depoimentos.astro` | 4184/403 | 6088/606 | 7469/750 | static |
| 8 | Dúvidas (FAQ) | `Faq.astro` | 4587/639 | 6694/572 | 8219/656 | click (native `<details>`) |
| 9 | Contato `#contato` (dark) + map | `Contato.astro` | 5225/813 | 7266/1039 | 8875/1043 | static + hover |
| 10 | Footer + WhatsApp FAB | `Rodape.astro` | 6038/76 | 8305/76 | 9918/113 | static |

Document height: 6115 / 8381 / 10031 px, original and clone alike.

## Grid & container

- One container `.zp-wrap`: `max-width:1200px; margin:0 auto; padding-inline:24px`.
- Section rhythm: `section{padding-block:clamp(64px,10vw,120px)}`. Sections 4, 7 and 8 zero their
  top padding inline (`style="padding-top:0"`) so they read as continuations.
- Breakpoints: **960px** (4-col grids → 2, two-column splits → 1, plans/testimonials → 1) and
  **760px** (nav links hidden, hero becomes a stacked 4:5 photo with the wordmark overlapping it,
  every grid → 1 column).

## Shared UI

`.zp-btn` (solid teal pill) / `.zp-btn--ghost` (ink outline pill), `.zp-eyebrow`, `.zp-head`
(eyebrow + H2 with teal italic `<em>` + optional lede), `.zp-ph` striped photo placeholder (4:5,
or 16:10 with `--wide`). All WhatsApp hrefs come from `src/clones/zani-pilates/data/contato.ts`.
