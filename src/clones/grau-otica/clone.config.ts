import type { Clone } from "../../data/clones/types";

/**
 * Grau Ótica — a one-page optical store told as a WebGL focus-pull.
 *
 * The 3D scene is the original Vite bundle, vendored under
 * public/clones/grau-otica/assets/ with its root paths re-prefixed; the page
 * markup is the original body. Owner-authorized reuse (2026-11-28).
 */
export const grauOticaClone: Clone = {
  meta: {
    slug: "grau-otica",
    name: "Grau Ótica",
    sourceUrl: "https://grau-otica-ashy.vercel.app",
    clonedAt: "2026-11-28",
    build: "astro",
    description:
      "Ótica com armações, lentes, sol com grau e exame de vista — óculos prontos em até 7 dias, contado como uma cena WebGL.",
    category: "Retail & Eyewear",
    tags: ["astro", "pt-BR", "webgl", "three.js", "lenis"],
    cover: "/clones/grau-otica/images/cover.png",
  },
  routes: [{ path: "/grau-otica/", label: "Home", sourcePath: "/" }],
};
