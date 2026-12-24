# Zani Pilates — Behaviors

## Motion tier: **Light**

No JavaScript at all on the original. No Framer Motion, GSAP, Lenis/Locomotive, canvas/WebGL,
Lottie, video, particles or scroll reveals. Every behaviour is native CSS/HTML, so the clone
reproduces all of them and **nothing is deferred or substituted**.

## Inventory (each was replayed on original and clone at 1440px; results identical)

| Behaviour | Trigger | Before → after | Transition |
|---|---|---|---|
| Primary button hover | `:hover` on `.zp-btn` | bg `rgb(30,138,126)` → `rgb(15,95,87)` | `background .2s` (default `ease`) |
| Ghost button hover | `:hover` on `.zp-btn--ghost` | bg transparent / ink text → bg `rgb(20,33,31)` / white text | `background .2s`; color switches instantly |
| Nav link hover | `:hover` on `.zp-links a` | opacity `.8` → `1` | none (instant) |
| FAQ accordion | click on `summary` (native `<details>`) | closed → open; marker `+` → `−` (`::after`); first item 141px tall when open | none (instant, UA default) |
| Anchor navigation | nav links / "Ver planos" / header CTA | jump to `#aulas` `#estudio` `#planos` `#contato` (planos lands at scrollY 3377 @1440) | `html{scroll-behavior:smooth}`; `auto` under `prefers-reduced-motion` |
| WhatsApp FAB | always | fixed bottom-right, 58px green circle, shadow `0 8px 24px rgba(0,0,0,.18)` | none |
| Header | scroll | **no change**: absolute, it scrolls away (not sticky) | — |
| Hero wordmark | static | `mix-blend-mode:multiply` teal over the photo | — |

## Scroll sweep

Scrolled top → bottom at 1440, 768 and 390: nothing changes on scroll (no sticky, no reveal, no
parallax, no snap). The Google Maps iframe is `loading="lazy"`.

## Responsive sweep

- **≤960px:** aulas 4 → 2 columns; steps 4 → 2 (step 2 loses its right rule); studio and contact
  splits → 1 column; plans and testimonials → 1 column; band 4 → 2.
- **≤760px:** nav links hidden and the header CTA shrinks (`.75em 1.1em`, `.82rem`); the hero
  becomes block flow: the photo turns into a relative 4:5 image (the mobile WebP via `<picture>`),
  the gradient `::after` is hidden, and the wordmark goes to `34vw` with `margin-top:-.42em` so it
  overlaps the photo's bottom edge; `.zp-next` aligns left; every grid → 1 column; steps get bottom
  rules instead of side rules.

## Deliberate differences

- **Fonts self-hosted:** the original loads Google Fonts; the clone serves the same latin woff2
  files from `/clones/zani-pilates/fonts/` (variable ranges `400 600` / `400 700`). Rendering is
  pixel-identical.
- **WhatsApp links generated:** `waLink(message)` in `data/contato.ts` builds every `wa.me` href;
  `encodeURIComponent` reproduces the original's encoding byte for byte (all 7 hrefs compared equal).
- **Reset compensation:** the shared `reset.css` zeroes `<p>` margins; `base.css` restores the UA
  `1em` margins the original relies on.
- **Dev-only scripts:** in `astro dev` the page carries Vite/dev-toolbar modules; the production
  build ships only the JSON-LD script, like the original.
