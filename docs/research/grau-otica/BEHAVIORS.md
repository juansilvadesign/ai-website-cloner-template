# Grau Ótica — Behaviors

**Motion tier: HEAVY.** One fixed WebGL canvas (three.js) draws the whole story; Lenis smooth scroll (`html.lenis`) drives it along a 29,130px track at 1440x900.

**Strategy (owner's decision, 2026-11-28): reuse the original bundle.** The 3D scene is not rebuilt or substituted with video. The Vite bundle (`index-DXP2cj0a.js`, its module worker `frente.worker-p5aVoFMW.js`, `index-DnPMahds.css`, the Optiker font) is vendored under `public/clones/grau-otica/assets/`. Its only root-relative paths (3 in JS, 4 in CSS, 13 in the HTML) are rewritten to `/clones/grau-otica/…`. The worker is resolved via `new URL('/clones/grau-otica/assets/…', import.meta.url)`.

## Stack signals
| Signal | Found | Handling |
| --- | --- | --- |
| `<canvas class="palco">` WebGL2 | yes | original bundle |
| three.js | in bundle | original bundle |
| Lenis (`html.lenis`) | yes | original bundle |
| Framer / GSAP / Lottie / video | none | — |
| Web Worker (`frente.worker`) | yes | vendored, path rewritten |

## Layers (z-order)
1. `canvas.palco` — fixed WebGL stage.
2. `.placa` — hidden "reading layer": the copy and lens-card photos (`.cartao[data-src]`) the WebGL redraws, blurred outside the lens and sharp inside it.
3. `.interface` — fixed UI: `header.nav`, the scene captions (`section.hero/armacoes/lentes/sol/dias`).
4. `main.trilha#topo` — the scroll track: six `section.cena` (abertura 1620, armações 5220, lentes 6840, sol 4320, dias 5760, fecho 3060 px at 900h), then `section.fim#agendar` (form) and `footer.rodape#contato`.
5. `.carga` — loader: acuity readout counting 20/200 → 20/20 while assets load.
6. `.barra` — custom scrollbar thumb (native scrollbar hidden).

## Interaction model
- Scroll-driven (Lenis → scene timeline). Not click/tab-driven.
- Nav links jump to `#armacoes`, `#lentes`, `#agendar`, `#topo`.
- Form: name/WhatsApp fields with focus underline and error state (`#ff7a5c` + `refoca` keyframe); day chips Seg–Sáb, period Manhã/Tarde; submit "Agendar exame". No backend (static on the source too).
- Hover: outlined pills fill (transform .5s cubic-bezier(.22,1,.36,1)).

## Deliberate differences
- The clone's `clone.css` adds the shared `reset.css` + tokens; the original stylesheet is loaded after and wins for every section rule.
- Canonical points to the source origin.
