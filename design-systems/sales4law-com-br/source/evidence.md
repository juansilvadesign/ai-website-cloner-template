# Evidence — sales4law.com.br (2026-11-28)

- Source: the served `index.html` (39 KB), `/assets/css/site.css?v=394158ff45` (66.7 KB) and `/assets/js/site.js?v=527ce7248a`, fetched with curl and read in full. Captures: Playwright Chromium, DPR 1.
- Every `high` token is copied from a `:root` variable or a literal rule in site.css; citations are in `tokens.source.json`.
- `derived` tokens:
  - Tablet section/gutter values are evaluated from clamps at 768px.
  - `--border` is the `--gray` neutral.
  - `--danger` is `--red-deep`; the site has no dedicated error hue.
- There is no light/dark theme toggle. The light paper sections are a per-section scope (`.claro`), not a theme.
- Font: Plus Jakarta Sans variable (OFL), self-hosted by the site as `pjs.woff2` / `pjs-italic.woff2`.
