# Madrugada Specification

## Overview
- **Target file:** `src/clones/sales4law-com-br/components/Madrugada.astro`
- **Source:** sales4law.com.br, markup copied verbatim from the served HTML by `port.py` (ids/classes are site.js hooks)
- **Screenshot:** `docs/design-references/sales4law-com-br/qa/original-1440.png`
- **Interaction model:** scroll-driven (GSAP pin)

## DOM Structure
Pinned 'madrugada' scene: WhatsApp chat built by site.js, messages type in as you scroll (GSAP). See the markup.

## Computed Styles
Exact values live in the ported first-party stylesheet (`styles/clone.css` = site.css verbatim); nothing was re-measured or approximated. Brand variables alias the OpenDesign tokens (`--red → --accent`, `--red-deep → --danger`, `--ink → --bg`, `--paper → --surface`, `--max → --container-max`, `--ease → --ease-standard`).

## States & Behaviors
Driven by the original `site.js` + GSAP, unchanged apart from URL prefixes and the demo contact. See `../BEHAVIORS.md`.

## Text Content
Verbatim in the component file.

## Responsive Behavior
shorter pin ≤900px / short viewports (from the ported media queries; main breakpoint 900px).
