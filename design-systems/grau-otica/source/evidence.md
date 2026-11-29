# Evidence — grau-otica

- **Source:** https://grau-otica-ashy.vercel.app/ (Vite build `index-DXP2cj0a.js`, `index-DnPMahds.css`), inspected 2026-11-28 with Playwright Chromium, 1440x900, DPR 1.
- **High confidence:** every colour, `--gutter`, `--nav-h`, `--raio-card`, `--t-*` sizes, `--ease-foco` — declared verbatim in the stylesheet's `:root`. Rendered type metrics (72px/68.4px/-3.24px on `#agendar h2`; 12.5px labels; 18px inputs; 999px pills) from `getComputedStyle()`.
- **Derived:** `--accent` = `--mel` (the UI is monochrome; the honey is the frame's material and the one warm brand colour); `--accent-on`, `--success` (= verde-garrafa, no success state exists in the UI); `--leading-body` 1.3 from `normal` leading boxes; section-y steps (scenes are pinned, not padded).
- **Dark-only:** no light theme exists; the single palette is serialized under `themes.light` because the emitter requires it.
- **Not tokenizable:** the WebGL scene (three.js, frame/case/spotlight, blur-outside-lens shader). The clone reuses the original bundle for it.
- **Fonts:** Satoshi 400/500/700/900 (self-hosted woff2, Indian Type Foundry — free licence via Fontshare); Optiker → "Optician Sans" (licence not verified).
