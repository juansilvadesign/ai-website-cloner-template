# Grau Ótica — Page Topology

Source `/` → local `/grau-otica/` (single route).

| # | Section | Element | Position | Interaction |
| - | --- | --- | --- | --- |
| 0 | Stage | `canvas.palco` | fixed, behind all | scroll-driven WebGL |
| 1 | Reading layer | `.placa` (Tudo em foco; Quadrada/Gatinho/Aviador/Redonda; lens cards; Sol com grau; Prontos em até 7 dias) | fixed, redrawn by WebGL | scroll-driven |
| 2 | Nav | `header.nav` (Grau · Armações · Lentes · Exame de vista) | fixed top, height clamp(72px,9.4vh,104px) | anchor links |
| 3 | Hero caption | `section.hero` (Óculos prontos em até 7 dias · Agendar exame · 20/20) | fixed overlay | scroll fade |
| 4 | Scene captions | `section.armacoes/lentes/sol/dias` | fixed overlay | scroll-driven |
| 5 | Scroll track | `main.trilha#topo` → `section.cena` ×6 | flow | Lenis |
| 6 | Booking | `section.fim#agendar` | flow | form |
| 7 | Footer | `footer.rodape#contato` | flow | links |
| 8 | Loader | `.carga` | fixed | time (asset load) |
| 9 | Scrollbar | `.barra` | fixed right | scroll |

Built as ONE Astro component (`src/clones/grau-otica/components/GrauStage.astro`) rendering the original body, because the bundle queries these exact selectors. Spec: `components/grau-stage.spec.md`.
