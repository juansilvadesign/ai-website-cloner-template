"""Write the per-component specs and PAGE_TOPOLOGY.md for the sales4law-com-br clone.

Usage (from the repo root): python3 -I docs/research/sales4law-com-br/write_specs.py
"""
R = "docs/research/sales4law-com-br"
PAPER = ("Entregas", "Beneficios", "Artigos", "Duvidas")
S = [
    ("Defs", "Inline SVG <defs> sprite + skip link", "static", "unchanged"),
    ("Nav", "Fixed glass pill nav: logo, 5 anchor links, red 'Ver minha cidade' CTA (opens the city modal)", "scroll-driven (glass state) + click", "links hide ≤900px"),
    ("Hero", "Full-bleed hero: WebGL smoke canvas #fx over .hero__fallback, Nicolas portrait (avif/webp srcset), 800-italic title, 2 CTAs, 3 checks, timed notification toasts (.avisos)", "time-driven (WebGL + toast cycle) + click", "stacks ≤900px; title clamp(2.05rem,9.2vw,3.6rem)"),
    ("Madrugada", "Pinned 'madrugada' scene: WhatsApp chat built by site.js, messages type in as you scroll (GSAP)", "scroll-driven (GSAP pin)", "shorter pin ≤900px / short viewports"),
    ("Sete", "'7 dias' statement over an animated wave", "scroll reveal", "unchanged"),
    ("Diferencial", "Two-column differential grid with a sticky .titulo-secao", "scroll (sticky title)", "title static, one column ≤900px"),
    ("Entregas", "Paper deliverables stage: phone with the WhatsApp assistant thread, avatar video (amostra-avatar.mp4), scroll-stepped items", "scroll-driven (GSAP) + video", "single column ≤900px"),
    ("Formatos", "Grid of the ad formats rendered by site.js (thumbs from foto-*-360.webp)", "scroll reveal + hover", "columns collapse ≤760/560px"),
    ("Amostras", "'Criativos de exemplo' auto-scrolling esteira (marquee) of sample ad cards", "time-driven (marquee)", "narrower cards ≤700px"),
    ("Funil", "'O funil anda sozinho' kanban: lead cards move columns as you scroll", "scroll-driven", "stacked ≤900px"),
    ("Beneficios", "Paper benefits list", "scroll reveal", "one column ≤900px"),
    ("Parte", "'A sua parte': what the lawyer still does", "scroll reveal", "one column ≤900px"),
    ("Risco", "Guarantee / risk-reversal block", "static", "unchanged"),
    ("Cidade", "City availability: glass quick-search form #form-rapido feeding the modal", "click", "stack ≤820px"),
    ("Fundador", "Founder bio with the nicolas-oculos portrait", "static", "stack ≤900px"),
    ("Artigos", "Paper article teaser cards linking to the upstream /artigos/", "hover", "one column ≤760px"),
    ("Duvidas", "FAQ: native <details> accordions (interpolate-size height animation)", "click", "one column ≤900px"),
    ("Final", "Final CTA with a red light glow", "static + click", "unchanged"),
    ("Rodape", "Footer links + legal line, decoded contact email", "hover", "wraps ≤560px"),
    ("ModalCidade", "<dialog> city request form (name, city, WhatsApp): validates, opens a mailto (DEMO: demo@example.com), swaps to a success state", "click", "full width ≤480px"),
]
for n, d, im, resp in S:
    with open(f"{R}/components/{n}.spec.md", "w") as f:
        f.write(f"""# {n} Specification

## Overview
- **Target file:** `src/clones/sales4law-com-br/components/{n}.astro`
- **Source:** sales4law.com.br, markup copied verbatim from the served HTML by `port.py` (ids/classes are site.js hooks)
- **Screenshot:** `docs/design-references/sales4law-com-br/qa/original-1440.png`
- **Interaction model:** {im}

## DOM Structure
{d}. See the markup.

## Computed Styles
Exact values live in the ported first-party stylesheet (`styles/clone.css` = site.css verbatim); nothing was re-measured or approximated. Brand variables alias the OpenDesign tokens (`--red → --accent`, `--red-deep → --danger`, `--ink → --bg`, `--paper → --surface`, `--max → --container-max`, `--ease → --ease-standard`).

## States & Behaviors
Driven by the original `site.js` + GSAP, unchanged apart from URL prefixes and the demo contact. See `../BEHAVIORS.md`.

## Text Content
Verbatim in the component file.

## Responsive Behavior
{resp} (from the ported media queries; main breakpoint 900px).
""")
rows = "".join(f"| {i} | {n} | {'paper (.claro)' if n in PAPER else 'ink'} | {im} |\n" for i, (n, d, im, r) in enumerate(S))
with open(f"{R}/PAGE_TOPOLOGY.md", "w") as f:
    f.write(
        "# sales4law.com.br — Page topology\n\n"
        "A single long page: 20,518px tall at 1440 and 22,974px at 390. The fixed glass `Nav` overlays everything, and "
        "`ModalCidade` is a top-layer `<dialog>`. `<main id=\"conteudo\">` holds 16 sections that alternate ink (dark) "
        "and paper (`.claro`).\n\n| # | Component | Ground | Interaction |\n|---|---|---|---|\n" + rows +
        "\nThe assembly is in `src/pages/sales4law-com-br/index.astro`. `port.py` asserts that re-joining the pieces "
        "reproduces the served `<body>` byte for byte.\n")
print(len(S), "specs")
