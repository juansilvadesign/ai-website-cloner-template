# Zani Pilates — extraction evidence

- **Target:** <https://zani-pilates.vercel.app/>, the only route (`lang="pt-BR"`). It ships
  `noindex, nofollow` with a source comment saying it is a sales preview.
- **Inspected:** 2026-12-24 with Playwright Chromium at device scale 1. Captures were taken at
  1440 × 900, 768 × 1024 and 390 × 844. No consent wall, no login, no theme toggle.
- **Stack signals:** one static `index.html` (21 KB) with an inline `<style>`, Google Fonts
  (Fraunces and Manrope), three WebP hero variants and a Google Maps iframe. **No JavaScript**: the
  only script is LocalBusiness JSON-LD. No canvas, WebGL, Lottie, video or smooth-scroll library.
- **Primary evidence:** the inline stylesheet, read in full. It declares the palette as
  `:root{--zp-*}`, and every value in `tokens.source.json` cites the rule it came from.
- **Spot checks:** the live computed values matched the source: the wordmark resolved to
  `345.6px` at 1440, the H2 to `57.6px`, `35.3px` and `32px` at 1440, 768 and 390, button
  hover `rgb(15, 95, 87)`, and all six font faces loaded.

## Confidence notes

- **High:** every colour, font stack, type size, spacing value, radius, shadow and duration is a
  literal declaration in the source stylesheet.
- **Derived:** `--success` is the WhatsApp green (there are no state colours). `--text-3xl` is the
  step numeral, because the semantic H1 is a small sans lede. `--radius-lg` reuses the 18px card
  radius, since nothing is rounder. `--ease-standard` is the CSS default `ease`, because the one
  transition names no timing function.
- **Fallback:** `--accent-active`, `--warn`, `--danger`, `--font-mono`, `--space-1/2`,
  `--motion-fast`, `--elev-flat`, `--elev-ring` and `--focus-ring` keep the OpenDesign defaults.
  The site has no counterpart for them.
- **Alias:** `--fg-2`, `--meta` and `--border-soft` alias their schema siblings.

## Values outside the schema (clone-local literals)

The schema has no slot for these, so they stay literal in the page clone's section CSS, exactly
where the original declares them:

- `#7fd3c8`: mint, the accent on dark grounds (`.zp-band strong`, `.zp-contato h2 em`, the
  contact eyebrow inline style).
- `#e9efed`: text on the dark tier (`.zp-band`, `.zp-exp`, `.zp-contato`).
- `#e4e0d6`: the photo-placeholder ground, plus its stripe `rgba(20,33,31,.05)`.
- The hero wash `rgba(245,243,238,.55 → 0 → .92)` is the canvas colour at varying alpha.

## Content caveats

The WhatsApp number `(51) 99999-0000` / `5551999990000`, the "Nome da aluna" testimonials and
the "Foto: …" tiles are placeholders **in the original**. They were cloned verbatim, not invented.
