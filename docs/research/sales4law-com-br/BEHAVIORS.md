# sales4law.com.br — Behaviors

**Motion tier: Heavy.** The page has a WebGL canvas, GSAP-pinned scroll scenes, a marquee, timed toasts and video. Strategy: the first-party `site.js` and `gsap.min.js` are **ported unchanged**, so every effect is the original and none were reimplemented or substituted.

## Stack signals
- `gsap.min.js`. There is no ScrollTrigger file; site.js drives the pinned scenes with its own scroll math.
- `<canvas id="fx">`: a WebGL shader in the hero, with a static `.hero__fallback` when WebGL is unavailable.
- `<video class="video-fone__v">`: `preload=none`, poster `amostra-avatar-capa.webp`, preview clip `amostra-avatar-previa.mp4`.
- `fetch(legenda.json)`: captions for the avatar video.
- Native scroll; no Lenis or Locomotive. `interpolate-size:allow-keywords` animates the FAQ `<details>`.
- `html.js` class gate: reveal states are hidden only when JS runs.

## Deliberate differences from upstream
1. **The city form is in demo mode.** site.js `oe.email` is `demo@example.com` instead of the business's real inbox, so a test submission never reaches them. Verified: submitting opens `mailto:demo@example.com?subject=Minha cidade: …`. The visible footer copy still names the real address.
2. **The Cloudflare email obfuscation** (`/cdn-cgi/…/email-decode.min.js`) is decoded at port time into plain text and `mailto:` links. The decoder script is dropped.
3. **`/artigos/*` links point to the live upstream site.** Those pages are not cloned.
4. **Head meta** (canonical, og:url, og:image and the JSON-LD) keeps the upstream absolute URLs verbatim.

## QA (2026-11-28, Playwright Chromium, DPR 1, 900px viewport height)
- Full-page heights are identical: 20,518px at 1440 and 22,974px at 390. No horizontal overflow. 0 failed requests and 0 page errors on both the original and the clone.
- SSIM is 0.981 at 1440 and 0.994 at 390. Every 1000px band below 0.99 is time-phase only, checked by eye: the hero's WebGL smoke frame and the marquee and toast positions. The markup and styles match.
- Replay checks: the nav CTA opens the modal, the 3 fields fill, the form submits to the demo mailto and swaps to its success state.
- Not replayed: hover states are inherited from the verbatim CSS and were not checked one by one. Safari was not tested.
