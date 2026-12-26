---
name: ai-website-cloner fork — project memory
description: Live state for the website-cloner fork — what shipped and what is next
type: project
---
# ai-website-cloner fork — Project Memory

> **Migrated out of the global memory router 2026-08-16.** The router keeps a one-line stub pointing here; ⛔ new detail lands in this file, not in the router.
>
> ⚠️ **This repository is PUBLIC.** No credentials or tokens in this file.

## ▶ Live resume state

- ✅ **Platform recipes and `npm run platform` (2026-12-26):** Webflow, Framer and WordPress, in the skill's `references/`. The tool names the recipe, lists the traps on the page and the widths where its layout changes; with `--clone` it fails a clone that still uses the original (files, analytics, forms). Proof: `npm run test:platform` (18 tests, about 3 minutes; 43 of 43 sabotages caught). Live: 3 sites and 2 real clones, 10 times each, always the same answer, except one browser crash from low memory, reported as `2`. Nine more real clones stand alone too. ⚠️ `bridgeandhuman-com` changes to its phone layout at 1023px and the original at 809px; not corrected. ⚠️ `raffaeladrumond-com-br` is about 7,400px taller than its live original at 1440px: not known whether the site changed since.
- ✅ **`npm run routes` (2026-12-26): every page of a site, listed before cloning**, then checked against the site and against the clone. Same exit codes. Proof: `npm run test:routes` (26 tests, about 5 minutes; 32 of 32 sabotages caught). Live `helloparul.in`: 6 pages, 10 of 10; its pages open only through buttons, so the tool presses them. Our `helloparul-in` clone lacks the new `side-quests` page. ⚠️ `marcos-arruda.com` was not measured: the crawl was stopped by low memory.
- ✅ **`npm run compare:text` (2026-12-26): the clone has exactly the original's text**, hidden text included. Same exit codes as `compare`, same page visit (`scripts/lib/page-visit.mjs`). Proof: `npm run test:compare:text` (53 tests, about 3 minutes; 20 of 20 sabotages of the tool were caught). Live `capia`: faithful clone passed 10 of 10; one wrong letter, one lost and one invented sentence failed 3 of 3 each. `zani-pilates` and `grau-otica` match too. ⚠️ Heavy WebGL pages need `--drift 0`, in both tools. Older hand-rebuilt clones do differ from their live originals (`marcos-arruda-com`, `helloparul-in`, `bio-nutriruama-com-br`); nobody has corrected them.
- ✅ **`npm run compare` (2026-12-26): pixel comparison with a noise margin**, Phase 6 of the skill. Exit 0 match, 1 differs, 2 could not be measured (never a pass). Proof: `npm run test:compare` (36 tests, real browser). On the live `capia` original, which floats by itself, the faithful clone passed 12 of 12 and one wrong letter failed 3 of 3. `playwright-core` 1.65.1 is a dev dependency. The browser tests are not in CI yet: the job is written, but the push needs a GitHub login with the `workflow` scope. ⚠️ The "18,500px" test failed locally once on 2026-12-26 with "Unable to capture screenshot" and passed later that day (36 of 36), with the same comparison code: low memory is the likely cause. ⚠️ The `sales4law-com-br` original was redesigned on 2026-12-24, so that clone no longer matches its live source.
- ✅ **`zani-pilates` clone (2026-12-24): Astro page + `design-systems/zani-pilates` (guard 100).** The source is one hand-written static HTML file (inline CSS, no JS), ported verbatim like `capia`. The production build is pixel-identical to the original at 1440 and 390 (0 px over threshold). Re-skin the WhatsApp CTAs via `src/clones/zani-pilates/data/contato.ts`. The phone number, testimonials and photo tiles are placeholders in the original too. Run final QA against `astro preview`: the dev toolbar pollutes `astro dev` captures.
- ✅ **`capia` clone (2026-11-24): Astro page + `design-systems/capia` (guard 100).** The source is a Vite site with hand-written CSS and JS, so it was ported verbatim: CSS split by section in cascade order, JS ported line for line. Static pixels match at 1440/390; only clock-driven floats differ. Ejects standalone, verified with a build and runtime check. Meant as a reusable client template: re-skin via `src/clones/capia/data/cardapio.ts` + `public/clones/capia/img/`; the newsletter form has no backend.
- ✅ **Eject fixes (2026-11-24):** it now carries bare npm imports into the generated `package.json`, and rewrites every `srcset` candidate.
- ✅ **Shelf recreation committed and QA-green.**
- ✅ **Upstream sync 2026-10-05:** judged all 38 commits up to `ee3f5a2` (v0.6.1), ported the cloning rules that fit, patched both dependency trees (Next.js 16.3.8, Astro 7.3.5), and recorded upstream with an ours-merge. Verdicts: `.github/upstream-triage.json`; reasoning: `ROADMAP.md`, Harvesting from upstream.
- **Next:**
  1. **Mint OAuth**
  2. The **19-book GLB pack**

## 📚 Detailed history

⚠️ **This repository is PUBLIC, so the full internal history is deliberately NOT kept here.** This file carries the sanitized technical state only.

The complete record lives in the private `ai-synthesizer` workspace at `knowledge/projects/_memory/project_ai_website_cloner_fork.md` — session-by-session, including the parts that must not be published (hosting account details, client agreements, internal IDs). Folded there 2026-08-17.
