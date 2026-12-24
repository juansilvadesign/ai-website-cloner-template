import type { Clone } from "../../data/clones/types";

export const zaniPilatesClone: Clone = {
  meta: {
    slug: "zani-pilates",
    name: "Zani Pilates",
    sourceUrl: "https://zani-pilates.vercel.app/",
    clonedAt: "2026-12-24",
    build: "astro",
    description:
      "A one-page local pilates studio site: full-bleed photo hero with a giant multiply-blended serif wordmark, stats band, class and plan cards, a native-details FAQ and WhatsApp CTAs throughout.",
    category: "Health / fitness studio",
    tags: ["astro", "local-business", "pilates", "landing-page", "whatsapp", "pt-br", "template", "no-js"],
    cover: "/clones/zani-pilates/seo/cover.png",
  },
  routes: [
    {
      path: "/zani-pilates/",
      label: "Zani Pilates homepage",
      sourcePath: "/",
    },
  ],
};
