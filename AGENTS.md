<!-- BEGIN:nextjs-agent-rules -->
# The retained Next.js target is version-specific

Before editing `templates/nextjs/`, read the relevant guide in
`templates/nextjs/node_modules/next/dist/docs/`. APIs and conventions may differ
from training data. This rule does not apply to the Astro root.
<!-- END:nextjs-agent-rules -->

# Website Reverse-Engineer Template

## What This Is
A **design-system-first** website reverse-engineer, driven **only by Claude Code**. Point it at one or more URLs; it extracts the target's design system — screenshots, computed styles, assets, real content — and serializes that into a portable **OpenDesign** package, then (optionally) rebuilds the page from it in **Astro** (the target default) or **Next.js** (retained).

This is version 0.4.0 of a hard fork of [`JCodesMore/ai-website-cloner-template`](https://github.com/JCodesMore/ai-website-cloner-template), reshaped per [`docs/FORK-PLAN.md`](docs/FORK-PLAN.md). The Claude-Code-only workflow, OpenDesign emitter and final guard, Astro default, retained Next.js target, and 1440px/390px visual-QA contract are shipped. Run `/clone-website <url1> [<url2> ...] [--build astro|nextjs|none] [--slug <name>]`.

## Tech Stack
- **Default framework:** Astro 7, static output, TypeScript strict
- **Default styling:** vanilla scoped CSS consuming `design-systems/<slug>/tokens.css`
- **Retained target:** Next.js 16 + React 19 + shadcn + the emitted `tailwind-v4.css`
- **Design system:** OpenDesign v1 rich package, always emitted and validated
- **Deployment:** static Astro output in `dist/` (Docker serves it with nginx)

## Commands
- `npm run dev` — Start the Astro dev server (hub at `/`, clones at `/<slug>/`)
- `npm run dev -- --clone <slug>` — Serve one clone's real ejection at the root,
  from a wiped-and-re-ejected `temp/preview-<slug>/`. A snapshot: restart to pick
  up source edits
- `npm run check` — Lint + Astro/script typechecks + static production build
- `npm run check:design-system -- --brand <slug>` — Run OpenDesign's guard
  checks against one emitted package
- `npm run eject -- <slug> [target-dir]` — Copy one clone out as a standalone
  Astro project (`--force`, `--git`, `--dry-run`). Also the hub's dev-only
  **Use as template** button
- `npm run platform -- --original <url> --slug <slug>` — Tell whether Webflow, Framer
  or WordPress made a page, which recipe to read, which traps are on it, and at
  which widths it changes. With `--clone <url>`, check that the clone uses nothing
  of the original. Exit `0` recipe found or clone stands alone, `1` the clone still
  uses the original, `2` no recipe or could not be read
- `npm run routes -- --original <url> --slug <slug>` — List every page of a site
  before cloning it. Later, with only `--slug`, check that the list is still
  complete; with `--clone <url>`, that the clone has every page. Exit `0` complete,
  `1` a page is missing, `2` could not be settled
- `npm run compare -- --original <url> --clone <url> --slug <slug>` — Measure a
  clone against the live original at 1440px and 390px, ignoring what the original
  changes by itself. Exit `0` match, `1` differs, `2` could not be measured
- `npm run compare:text -- --original <url> --clone <url> --slug <slug>` — Check
  that the clone has exactly the original's text, hidden text included. Same exit
  codes
- `npm run test:platform`, `npm run test:routes`, `npm run test:compare` and
  `npm run test:compare:text` — Prove that the four reject wrong lists and wrong
  clones
- `npm run check:nextjs` — Validate the retained Next.js target
- `npm run check:release` — Check Astro, the PsiAtiva reference package, and
  retained Next.js
- `npm run build` — Build Astro into `dist/`
- `npm run preview` — Preview the Astro production build

## Code Style
- TypeScript strict mode, no `any`
- PascalCase components, camelCase utilities
- Astro: semantic HTML, scoped vanilla CSS, OpenDesign variables, no Tailwind
- Next.js: utilities from the synced OpenDesign Tailwind cache; no duplicate tokens
- Static-first: hydrate only genuinely interactive islands
- 2-space indentation
- Responsive: mobile-first

## Design Principles
- **Pixel-perfect emulation** — match the target's spacing, colors, typography exactly
- **No personal aesthetic changes during emulation phase** — match 1:1 first, customize later
- **Real content** — use actual text and assets from the target site, not placeholders
- **Beauty-first** — every pixel matters

## Project Structure

**Clones are namespaced by slug and coexist.** The root URL is a hub listing every
clone; each clone serves from `/<slug>/`. Nothing a clone owns is written to a
shared path — that is what stops a new run from overwriting the last one.

```
src/
  pages/
    index.astro                # THE HUB — never written by a clone run
    <slug>/                    # one clone's routes
  clones/<slug>/               # one clone: everything else it owns
    clone.config.ts            #   its registry entry
    components/                #   static-first Astro sections
    layouts/BaseLayout.astro   #   its own metadata, lang, canonical, favicon
    styles/clone.css           #   its tokens.css import + token-dependent globals
    types/
  components/hub/              # hub UI (CloneHub, CloneCard)
  data/clones/                 # registry: types.ts + index.ts (allClones)
  layouts/HubLayout.astro      # hub shell
  styles/
    reset.css                  # SHARED, token-free — never add tokens here
    hub.css                    # hub-only palette
public/
  clones/<slug>/               # one clone's assets: images/, videos/, seo/
docs/
  research/
    INSPECTION_GUIDE.md        # shared guide
    <slug>/                    # one clone's evidence: topology, behaviors, specs
  design-references/<slug>/    # screenshots and QA composites
scripts/                       # emission, validation, asset tooling
design-systems/<slug>/         # validated OpenDesign packages
templates/nextjs/              # retained Next.js target + independent lockfile
```

A clone owns exactly five paths: `src/clones/<slug>/`, `src/pages/<slug>/`,
`public/clones/<slug>/`, `design-systems/<slug>/`, and `docs/research/<slug>/`.
Every root-relative reference inside a clone must be prefixed — `/clones/<slug>/…`
for assets, `/<slug>/…` for internal links — including CSS `url()` values and
hrefs defined inside data arrays. Register the clone in
`src/data/clones/index.ts` or it will not appear on the hub.

## MOST IMPORTANT NOTES
- When launching Claude Code agent teams, ALWAYS have each teammate work in their own worktree branch and merge everyone's work at the end, resolving any merge conflicts smartly since you are basically serving the orchestrator role and have full context to our goals, work given, work achieved, and desired outcomes.

@docs/research/INSPECTION_GUIDE.md
