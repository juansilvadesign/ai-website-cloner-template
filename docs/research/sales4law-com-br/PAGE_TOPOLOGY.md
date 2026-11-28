# sales4law.com.br — Page topology

A single long page: 20,518px tall at 1440 and 22,974px at 390. The fixed glass `Nav` overlays everything, and `ModalCidade` is a top-layer `<dialog>`. `<main id="conteudo">` holds 16 sections that alternate ink (dark) and paper (`.claro`).

| # | Component | Ground | Interaction |
|---|---|---|---|
| 0 | Defs | ink | static |
| 1 | Nav | ink | scroll-driven (glass state) + click |
| 2 | Hero | ink | time-driven (WebGL + toast cycle) + click |
| 3 | Madrugada | ink | scroll-driven (GSAP pin) |
| 4 | Sete | ink | scroll reveal |
| 5 | Diferencial | ink | scroll (sticky title) |
| 6 | Entregas | paper (.claro) | scroll-driven (GSAP) + video |
| 7 | Formatos | ink | scroll reveal + hover |
| 8 | Amostras | ink | time-driven (marquee) |
| 9 | Funil | ink | scroll-driven |
| 10 | Beneficios | paper (.claro) | scroll reveal |
| 11 | Parte | ink | scroll reveal |
| 12 | Risco | ink | static |
| 13 | Cidade | ink | click |
| 14 | Fundador | ink | static |
| 15 | Artigos | paper (.claro) | hover |
| 16 | Duvidas | paper (.claro) | click |
| 17 | Final | ink | static + click |
| 18 | Rodape | ink | hover |
| 19 | ModalCidade | ink | click |

The assembly is in `src/pages/sales4law-com-br/index.astro`. `port.py` asserts that re-joining the pieces reproduces the served `<body>` byte for byte.
