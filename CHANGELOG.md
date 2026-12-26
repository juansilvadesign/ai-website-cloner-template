# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added
- Added platform recipes for Webflow, Framer and WordPress
  (`.claude/skills/clone-website/references/`) and `npm run platform`
  (`scripts/platform.mjs`), which tells what made a page, names the recipe, lists
  the recipe's traps that are on that page, and finds the widths at which its
  layout changes, so that the clone can be compared on both sides of each. With
  `--clone` it rejects a clone that still uses the original: files on its host or
  its platform's, its analytics, or a form that would send to its owner, which no
  comparison of pixels or text can see. `npm run test:platform` proves both
- Added `npm run routes` (`scripts/route-list.mjs`), which lists every page of a
  site before it is cloned. It follows links, reads the sitemap, scrolls, and
  presses buttons, because some sites have pages no link leads to. Later it checks
  the list against the site, and the clone against the list: missing pages, wrong
  pages, broken links, links back to the original. An address it could not see is
  exit code 2, never a complete list. It never signs in, touches a form or gets
  around a block, respects robots.txt, and lets nothing be sent by an ordinary
  button. `npm run test:routes` proves that it rejects incomplete lists
- Added `npm run compare:text` (`scripts/text-compare.mjs`), which checks that a
  clone has exactly the text of its original: nothing lost, invented, reworded or
  moved. It reads visible and hidden text (closed accordions, phone menus, slides
  off screen, CSS `content`, form fields, open shadow roots) and does not care how
  the HTML cuts it up. Text the original changes by itself must match something it
  showed; what cannot be settled is exit code 2, never a match.
  `npm run test:compare:text` proves that it rejects wrong clones. The page visit
  it shares with `npm run compare` moved to `scripts/lib/page-visit.mjs`
- Added `npm run compare` (`scripts/pixel-compare.mjs`), a pixel comparison with a
  noise margin. It photographs the original at least twice, measures what changes
  by itself, and fails the clone only for differences beyond that, at 1440px and
  390px. Photographs are spread in time, because motion driven by the clock looks
  still otherwise, and a failure is confirmed with extra ones of both pages. A
  page that refuses the visit, is blank, or moves too much is "could not be
  measured" (exit code 2), never a match. `npm run test:compare` proves that it
  rejects wrong clones, in a real browser. `sharp` is now a declared dev
  dependency, at the version Astro already installed. `playwright-core`
  is a dev dependency, pinned to 1.65.1
- Added the **sales4law-com-br** clone (2026-11-28): `sales4law.com.br/`, a
  legal-marketing landing page for INSS lawyers (WebGL hero, GSAP-pinned
  WhatsApp scenes, a marquee and a city modal). The site is hand-written static
  HTML, so `docs/research/sales4law-com-br/port.py` splits the served body into
  20 verbatim Astro sections (it asserts byte-identical reassembly) and ports
  site.css and site.js unchanged. The city form is in demo mode
  (`demo@example.com`), Cloudflare-obfuscated emails are decoded, and article
  links point upstream. The OpenDesign package passes the guard with a score of
  100. QA: identical full-page heights and SSIM 0.981 at 1440 and 0.994 at 390,
  where the gap is WebGL and marquee timing only.
- Added the **zeromrr-club** clone (2026-11-26): `zeromrr.club/` (a streetwear
  drop staged as a PS2-era console game: three.js garage, character-select tee
  panel, memory-card signup) at `/zeromrr-club/`, and
  `playbook.zeromrr.club/playbook` at `/zeromrr-club/playbook/`. Both sites are
  hand-written static HTML, so their stylesheets and scripts are ported
  verbatim. Analytics are off, and signups run in demo mode. The 30 inline
  base64 images are extracted to files and the fonts are self-hosted
  (`scripts/download-zeromrr-club-assets.mjs`). `design-systems/zeromrr-club`
  passes the OpenDesign guard (score 100).
- Added `.claude/skills/clone-website/references/framer-and-motion.md` as an
  on-demand reference for Framer assets, motion drivers, pinned scenes, Lenis,
  and state-based verification in Astro and the retained Next.js target
- Added **clone ejection** — `npm run eject -- <slug> [target-dir]`
  (`scripts/eject-clone.mjs`), which copies one clone out as a standalone Astro
  project with its own `package.json`, `astro.config.mjs`, `tsconfig.json`,
  `.gitignore`, `.nvmrc`, and a README generated from its `clone.config.ts`. Runs
  on `npm i && npm run dev` with no dependency on this repo. Supports `--force`,
  `--git`, `--dry-run`, and `--json`; defaults to `../<slug>-clone`; refuses a
  non-empty target without `--force`, any path inside this repo, and a
  `build: "none"` clone
- Added a reference-type-aware rewriter to that script. Root-relative URLs drop
  the namespace (`/clones/<slug>/…` → `/…`, `/<slug>/…` → `/…`), while relative
  module specifiers are resolved to a real file, mapped through the same plan the
  copy uses, and recomputed from the destination — a specifier is only rewritten
  when it resolves to a file that actually travels. The naive string replace would
  have corrupted every import, since `../../clones/<slug>/components/X.astro`
  contains `/clones/<slug>/`
- Added the **Use as template** control to each hub card: a dev-only form posting
  to `/api/eject`, a copy-the-CLI-command fallback in the static build, and
  nothing at all for a clone with no routes
- Added `npm run dev -- --clone <slug>`, which previews an ejection by serving one
  clone at the root instead of the hub. It runs the real ejector into a gitignored
  `temp/preview-<slug>/` — wiped and re-ejected on every start — and launches Astro
  with its working directory set there, so the preview is the ejected artifact
  itself rather than a route remap that would still serve `/clones/<slug>/…` URLs.
  A snapshot by nature: source edits need a restart
- Added `scripts/dev.mjs` behind the `dev` script to host that flag. Every other
  argument is passed through and signals are forwarded, so plain `npm run dev` is
  unchanged
- Added the dev-only eject endpoint at `src/dev/eject-endpoint.ts`, injected as
  `POST /api/eject` by `astro.config.mjs` only when the command is `dev`. It
  shells out to the same script the CLI runs, so the button and the terminal
  cannot diverge, and it never accepts `--force`
- Added a **clone hub** at the root URL listing every registered clone with its
  routes, source URL, emitted design system, and extraction date. Pure Astro with
  scoped vanilla CSS (`src/layouts/HubLayout.astro`,
  `src/components/hub/CloneHub.astro`, `src/components/hub/CloneCard.astro`), with
  its own neutral light/dark palette in `src/styles/hub.css` so it never depends on
  a clone's tokens
- Added a **clone registry** — `src/data/clones/types.ts` and
  `src/data/clones/index.ts` (`allClones`, `getCloneBySlug`, `builtClones`) — fed by
  one `src/clones/<slug>/clone.config.ts` per clone
- Added `src/clones/appcie/clone.config.ts`, registering the CIE Validação DNE
  design system as a `build: "none"` entry. Its package was emitted in `1933e48` but
  its page never existed, which the hub now shows explicitly
- Added `scripts/check-nextjs-audit.mjs` and `npm run check:nextjs-audit`, which
  re-run the retained target's dev-only advisory experiment and return a
  `RESOLVED` / `UNBLOCKED` / `BLOCKED` verdict instead of leaving it to be
  re-derived by hand
- Added a `dependency-watch` job to the weekly workflow that publishes that
  verdict to the run summary and opens an issue the day the advisory becomes
  actionable
- Added the **Capiá** clone (`capia`, from capia-eta.vercel.app). It is a Vite
  site with hand-written CSS and JS, so the stylesheet is split by section in its
  original cascade order and the behaviour script is ported line for line. The
  ported behaviour covers Lenis, stacked sticky menu panels with a swappable item
  carousel, scroll-linked motion and a cursor photo trail. The menu items live in
  `data/cardapio.ts`, so the clone can be re-skinned as a template. Adds the
  `lenis` runtime dependency (pinned to the original's 1.3.27) and a `capia`
  profile in `scripts/download-assets.mjs`

### Fixed
- Fixed `npm run eject` writing a `package.json` that only listed `astro`. A
  clone that imports a runtime package (`lenis`, `three`) ejected into a project
  whose build failed. Bare imports in the copied files are now carried over at
  the root `package.json`'s ranges
- Fixed `npm run eject` rewriting only the first URL of a `srcset`. The other
  candidates kept their `/clones/<slug>/` prefix and 404'd in the ejected site
- Fixed CI failing on `typecheck:scripts` with `TS2688: Cannot find type
  definition file for 'node'`. The script passes `--types node`, but `@types/node`
  was only present as an optional peer transitive that a clean `npm ci` does not
  guarantee; it is now a direct root devDependency
- Fixed the weekly upstream watch going red while upstream was quiet. Issues were
  disabled on the fork, so `gh issue list` exited non-zero and failed the
  close-the-issue step; Issues are re-enabled and the requirement is documented

### Changed
- Expanded `/clone-website` with route ownership for pages from one origin,
  observed-rule reconnaissance, asset verification, shared-state guidance,
  local-link rules, boundary-based visual QA, and precise completion reports
- Extended `docs/research/INSPECTION_GUIDE.md` with a wider viewport sweep,
  lazy/reveal capture, script options, download validation, labeled comparisons,
  and separate overflow and failed-asset checks
- Ported these skill, guide, and reference rules from
  `JCodesMore/ai-website-cloner-template` v0.6.0–v0.6.1 (PRs #123 and #124),
  adapted to the fork's multi-clone Astro workflow
- **Clones are now namespaced by slug and coexist.** Previously every
  `/clone-website` run overwrote `src/pages/index.astro`, `src/components/`,
  `public/images/`, and the single design-system `@import` in
  `src/styles/global.css`, so the repository could only ever hold one clone's page.
  A clone now owns exactly five paths — `src/clones/<slug>/`, `src/pages/<slug>/`,
  `public/clones/<slug>/`, `design-systems/<slug>/`, `docs/research/<slug>/` — and
  the root URL belongs to the hub
- Replaced the single-tenant `src/styles/global.css` with a three-way split: a
  shared token-free `src/styles/reset.css`, a hub-only `src/styles/hub.css`, and a
  per-clone `src/clones/<slug>/styles/clone.css` that owns the `tokens.css` import
  and every token-dependent global rule
- Migrated the FESN clone into the namespaced layout: 4 routes now under `/fesn/`,
  11 components and its layout/types under `src/clones/fesn/`, 9 assets under
  `public/clones/fesn/`, and evidence under `docs/research/fesn/`. 18
  root-relative references were rewritten, including a CSS `url()` background and
  four hrefs declared inside data arrays
- Rewrote the `/clone-website` write-target contract in `SKILL.md` and
  `docs/research/INSPECTION_GUIDE.md` around the namespaced layout, with an
  ownership table, the registry-append step, and two new "What NOT to Do" rules
  covering shared-path writes and unprefixed root-relative references
- Corrected the Milestone E follow-up: the `brace-expansion` advisory does **not**
  clear once Next's plugin set accepts ESLint 10. Forcing `eslint@^10` resolves but
  only takes the finding from 9 to 6, since `eslint-config-next` bundles its own
  `eslint-plugin-import` / `-jsx-a11y` / `-react`, each pulling `minimatch@3.x`.
  Recorded the measured evidence, including that an `overrides` pin to the sole
  patched release breaks lint at runtime
- Changed how upstream is tracked. The fork still never takes upstream's tree, but
  once every new upstream commit has a verdict it now records the judged commit
  with `git merge -s ours`, so git, GitHub and the weekly watcher report new
  commits only. First sync: `ee3f5a2` (v0.6.1), 38 commits, on 2026-10-05.
  `ROADMAP.md`, `scripts/check-upstream.mjs` and `.github/upstream-triage.json`
  carry the new wording, a sync log, and verdicts for every merged PR up to #125

### Security
- Pinned the retained Next.js target to Next.js and `eslint-config-next`
  **16.3.8**. The 16.2 line had picked up a critical advisory, and upstream's own
  16.3.5 pin (PR #119) sat inside the same range. Next.js 16.3.8 resolves patched
  PostCSS and sharp releases itself, so the scoped `next` overrides were removed.
  Production audit: 0 findings; the 9 that remain are dev-only and have no
  non-breaking fix
- Refreshed the Astro root's lockfile with a plain `npm audit fix` (Astro 7.1.3 →
  7.3.5, plus devalue, sharp, svgo, smol-toml, js-yaml, nanoid and
  http-cache-semantics). `package.json` is unchanged. Audit: 10 findings, one
  critical, down to 0

## [0.4.0] - 2026-07-27

### Added
- Added an always-on OpenDesign v1 rich-package emitter, targeted guard runner,
  evidence contract, derived cache generation, and a validated PsiAtiva reference
  package
- Hardened `/clone-website` for motion-heavy sites with static-first graceful degradation, a motion budget, complexity triage, and documented video/screenshot fallbacks (upstream PR #56)
- Added an explicit opt-in ego-browser extraction backend with an MCP translation table while keeping Browser MCP as the default (upstream PR #68)
- Added the Astro 7 static page target at the repository root, with vanilla CSS consuming emitted OpenDesign variables
- Added `--build astro|nextjs|none` and `--slug` routing to the design-system-first clone workflow
- Added a separately buildable retained Next.js target under `templates/nextjs/` with a prebuild design-system sync bridge
- Added final acceptance gates requiring a fresh design-system guard, the selected
  target's production check, behavior replay, and final 1440px/390px side-by-side
  comparison artifacts
- Added `OPEN_DESIGN_ROOT`, `check:design-system`, and `check:release` support so
  the package contract can be validated both in the Notes workspace and in a
  standalone checkout

### Changed
- Recast the project as the Claude-Code-only, design-system-first
  `juansilvadesign/ai-website-cloner-template` hard fork and bumped both package
  manifests to `0.4.0`
- Documented `npx @playwright/mcp@latest` as the Playwright MCP server command without duplicating the existing browser-backend workflow (upstream PR #60)
- Raised the project Node.js baseline to 24 across local development, CI, Docker, and contributor-facing documentation
- Made OpenDesign emission and validation a gate before page construction, with static-first Astro builder prompts
- Rewrote the README and inspection guide around the emitted package, isolated
  build targets, durable evidence, and release acceptance flow
- Updated CI and Docker to build the Astro default; CI also validates the
  reference design system and retained Next.js target
- Locked Astro's `js-yaml` and `sharp` transitives to patched releases, leaving the root production audit clean

### Removed
- Removed the 12 non-Claude agent targets and both instruction-sync scripts,
  leaving `.claude/skills/clone-website/SKILL.md` as the only executable workflow

### Security
- Updated the retained target from Next.js 16.2.1 to 16.2.12 and
  `eslint-config-next` to match, superseding the originally queued 16.2.7 bump
- Patched Next's pinned PostCSS and optional sharp transitives and the shadcn MCP
  server transitive through scoped overrides; the retained production dependency
  audit now reports zero vulnerabilities

## [0.3.1] - 2026-03-29

### Fixed
- `sync-agent-rules.sh` failing to resolve `@file` imports on Windows due to CRLF line endings — platform instruction files now correctly inline the Inspection Guide content

## [0.3.0] - 2026-03-29

### Added
- Multi-URL support for `/clone-website` — clone multiple sites in a single command with parallel processing and isolated output
- CI quality gates via GitHub Actions — automated lint, typecheck, and build on every push and PR
- `npm run typecheck` and `npm run check` scripts for local quality validation
- `.gitattributes` for cross-platform line ending normalization
- `.nvmrc` to pin Node.js 20 for contributor consistency

### Changed
- Streamlined PR template — removed redundant checklist items and screenshots section
- Improved project description and README — clearer use cases, limitations, and modern wording
- Refined documentation and agent rules across all platforms for clarity and consistency
- Fixed CRLF handling in `sync-skills.mjs` for reliable Windows operation

### Removed
- Outdated use case from README documentation

## [0.2.0] - 2026-03-28

### Added
- Multi-platform AI agent support: Claude Code, Codex CLI, OpenCode, GitHub Copilot, Cursor, Windsurf, Gemini CLI, Cline/Roo Code, Continue, Amazon Q, Augment Code, Aider
- Platform-specific instruction files and `/clone-website` skill for each supported agent
- `scripts/sync-agent-rules.sh` to regenerate platform instruction files from AGENTS.md
- `scripts/sync-skills.mjs` to regenerate `/clone-website` skill across all platforms
- GEMINI.md for Gemini CLI configuration
- Supported Platforms table in README
- "Updating for Other Platforms" documentation section in README

### Changed
- README now describes the project as multi-agent (Claude Code recommended, not required)
- AGENTS.md updated with sync script reminders

## [0.1.1] - 2026-03-28

### Added
- Bug report and feature request issue templates
- Pull request template with checklist
- CHANGELOG.md following Keep a Changelog format
- Package.json metadata (description, repository, homepage, keywords, engines)

### Fixed
- LICENSE copyright holder now attributed to JCodesMore

## [0.1.0] - 2026-03-28

### Added
- Initial template scaffold for website reverse-engineering with Claude Code
- `/clone-website` skill for full-site cloning pipeline
- `/build-from-spec` and `/customize` skills
- Parallel builder agents with git worktree isolation
- Chrome MCP integration for design token extraction
- Comprehensive inspection guide and project structure documentation
- Next.js 16 + shadcn/ui + Tailwind CSS v4 base scaffold
- MIT license
- README with badges, demo section, quick start, and star history

[Unreleased]: https://github.com/juansilvadesign/ai-website-cloner-template/compare/v0.4.0...HEAD
[0.4.0]: https://github.com/juansilvadesign/ai-website-cloner-template/compare/v0.3.1...v0.4.0
[0.3.1]: https://github.com/juansilvadesign/ai-website-cloner-template/compare/v0.3.0...v0.3.1
[0.3.0]: https://github.com/juansilvadesign/ai-website-cloner-template/compare/v0.2.0...v0.3.0
[0.2.0]: https://github.com/juansilvadesign/ai-website-cloner-template/compare/v0.1.1...v0.2.0
[0.1.1]: https://github.com/juansilvadesign/ai-website-cloner-template/compare/v0.1.0...v0.1.1
[0.1.0]: https://github.com/juansilvadesign/ai-website-cloner-template/releases/tag/v0.1.0
