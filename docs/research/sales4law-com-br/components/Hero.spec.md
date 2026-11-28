# Hero Specification

## Overview
- **Target file:** `src/clones/sales4law-com-br/components/Hero.astro`
- **Source:** sales4law.com.br, markup copied verbatim from the served HTML by `port.py` (ids/classes are site.js hooks)
- **Screenshot:** `docs/design-references/sales4law-com-br/qa/original-1440.png`
- **Interaction model:** time-driven (WebGL + toast cycle) + click

## DOM Structure
Full-bleed hero: WebGL smoke canvas #fx over .hero__fallback, Nicolas portrait (avif/webp srcset), 800-italic title, 2 CTAs, 3 checks, timed notification toasts (.avisos). See the markup.

## Computed Styles
Exact values live in the ported first-party stylesheet (`styles/clone.css` = site.css verbatim); nothing was re-measured or approximated. Brand variables alias the OpenDesign tokens (`--red → --accent`, `--red-deep → --danger`, `--ink → --bg`, `--paper → --surface`, `--max → --container-max`, `--ease → --ease-standard`).

## States & Behaviors
Driven by the original `site.js` + GSAP, unchanged apart from URL prefixes and the demo contact. See `../BEHAVIORS.md`.

## Text Content
Verbatim in the component file.

## Responsive Behavior
stacks ≤900px; title clamp(2.05rem,9.2vw,3.6rem) (from the ported media queries; main breakpoint 900px).
