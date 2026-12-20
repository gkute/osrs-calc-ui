# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
npm start           # Dev server at http://localhost:4200 (proxies /api -> localhost:5023)
npm run build       # Production build + prerender -> dist/osrs-calc-ui/browser/, then sitemap and verify gates
npm run watch       # Dev build in watch mode
npm test            # Vitest unit tests in watch mode (*.spec.ts files)
npm run test:ci     # The same tests, once
npm run data:sync   # Refresh the skill data snapshots from the API (see "Data snapshots")
```

The backend API must be running on port 5023 for local development: all `/api/*` requests proxy there via `proxy.conf.json`. Skill tables do not need the API (they are bundled snapshots); player lookups, Grand Exchange prices and item/skill icons still do.

`npm run build` is `ng build && node scripts/generate-sitemap.mjs && node scripts/verify-prerender.mjs`. A failing verify step fails the build. CI (`.github/workflows/pr-checks.yml`) runs the tests and the build.

## Architecture

**Angular 22 standalone app** (no NgModules), hand-written SCSS with design tokens, no UI library. State is Angular signals and RxJS. The site is **prerendered at build time** (`@angular/ssr`, `outputMode: "static"`) and served as plain files; there is no server-side rendering at runtime.

### Prerendering: how routes exist in production

- `src/app/app.routes.server.ts` lists the server routes. `skills/:skill` is prerendered for every slug in `calculatorSlugs`; `**` prerenders every other (parameter-free) route.
- nginx (`nginx.conf`) serves `try_files $uri $uri/index.html =404`. **A route that is not prerendered to `<route>/index.html` is a 404 in production**, even if it works under `npm start`. So: a new page route must be a static path (or have `getPrerenderParams`), must be lazy-loaded (`loadComponent`), must set `title` and `data.seo`, and must be linked from somewhere. A bare directory such as `/guides` needs its own index page if you link to it.
- `scripts/generate-sitemap.mjs` writes `sitemap.xml` from the prerendered `index.html` files (not-found excluded).
- Unknown URLs render the `NotFound` component (`noindex`); nginx maps them to `/not-found/index.html` with a real 404 status.
- Everything that touches `window`, `localStorage`, `indexedDB` or HTTP for prices/hiscores/images must be guarded with `isPlatformBrowser`. A page's first render on the server and in the browser must match (hydration is on, `withEventReplay`): anything that depends on browser-only state (the saved player, for example) renders only after `afterNextRender`. Check the dev-mode console for NG05xx errors when you change a page.
- The initial bundle budget is 500 kB (about 391 kB now) and each component stylesheet has a 4 kB warning budget. Shared rules go into the global partials in `src/styles/`, not into component styles.

### Data snapshots

All skill tables (actions, quests, outfits, farming patches, prayer bonuses) are static data in the API. They are committed as `src/app/core/data/snapshots/{slug}.json` plus `skills-summary.json` and `meta.json` (`generatedAt`).

- `npm run data:sync` runs `scripts/sync-skill-data.mjs` (`--base` defaults to `http://localhost:5023/api`; `https://osrscalctool.com/api` also works). It rewrites the snapshots. **Never hand-edit the JSON.** After a sync run `npm run test:ci` and `npm run build`: the generated text and the verify gates look at the new numbers.
- A route resolver (`skillSnapshotResolver`) loads the snapshot for `skills/:skill` through explicit per-skill dynamic `import()` calls in `skill-snapshot.loader.ts` (variable import paths do not bundle) into `SkillSnapshotStore`. `SkillDataService` reads from that store, so the data is present synchronously on the server and in the browser. Do not fetch `public/` JSON with `HttpClient` during prerender.

### Generated page text and content rules

`src/app/core/content/skill-overview.ts` builds the explanatory text under each calculator (intro, methods by category and level band, quests, outfit, "what else the table shows", XP milestones, FAQs, "how this calculator works") **only from the snapshot and `xp-table.ts`**. Rules that the specs and the verify script enforce, and that edits must keep:

- Every number is interpolated from the data. No hand-typed game facts, no training advice, no "best", "fastest", "quickest", "optimal" (ranking claims). Say "highest XP per action in our data".
- **One wording per statement.** Variation comes only from data-driven branches (singular/plural, "every method" vs "n of m"). Never add synonym rotation, and never reword or pad text to satisfy a check. If honest output fails a check, stop and report it instead.
- **Ties are worded as ties.** A sentence that names the method with the highest or lowest XP (in the intro, a category, a level band or the XP range) says "30 XP, shared by A and B" when several methods give that figure (two or three tied methods are all named in data order; four or more give the count, then the first three), never one of them alone. A price-lookup sentence says the rows "name an item the table looks up a price for"; the data marks some of those items untradeable, so it never calls them Grand Exchange items.
- A method name appears in at most two paragraphs of a page; notes quoted from the data skip near-duplicates and any that rank methods.
- Prayer's level column is not presented as a Prayer level (`levelColumnNotSkillLevel` in `skill-content.ts`): its text says "the level listed in the data".
- `skillEditorial` in `src/app/core/content/skill-content.ts` is the `editorial` field: optional hand-written paragraphs per skill slug, shown after the generated text. It is empty on purpose, for the site owner to write. Never paste OSRS Wiki prose into it.
- The shared "How this calculator works" section and the level-99 FAQ are shared content, so they carry `data-boilerplate` and are excluded from the word and shared-sentence measures.

### Verify script gates (`scripts/verify-prerender.mjs`)

Runs after the build and exits non-zero listing every failure. It checks, among other things: every page file exists with a distinct title, description, canonical and one `<h1>`; one header/main/footer and the footer links; no ranking words in `<main>` (two verbatim notes from `agility.json` are exempt); every internal link resolves to a prerendered page; JSON-LD (WebSite on home, BreadcrumbList elsewhere); policy-page content; per skill page at least 240 words of paragraph prose, a unique intro, and a limit of 20% of paragraph words in sentences repeated on 10 or more other skill pages (the report prints each page's headroom in words; see "Content gate headroom" below); exactly one `data-boilerplate` section and it is how-it-works; **a methods-table row for every action in the snapshot, quest-locked ones included**; sort headings are buttons with one `aria-sort`; no `Back to Hiscores`; no skipped heading level inside `<main>`; `<details>` have a `<summary>`; not-found is `noindex` with no canonical; the sitemap matches the pages; every file carries the AdSense script; the how-it-works text names the Notes column only where the table has one and the Completed Quests panel only where a method needs a quest; and the ad-slot rule below.

### Content gate headroom (read before `npm run data:sync`)

The gate that limits a page to 20% of its paragraph words in sentences repeated on 10 or more other skill pages has little room on some pages. At the time of writing the tightest are **magic (2 words of headroom)** and **thieving (4)**, then crafting (7) and cooking (8). A `data:sync` that changes those snapshots can push a page over and fail the build. The intended remedy is to write that skill's `editorial` text in `src/app/core/content/skill-content.ts` (owner-written content, which adds unique words), not to lower the limit and not to reword or pad the generated sentences.

### Routing

Defined in `src/app/app.routes.ts` (all lazy except the 404 page): `/` home, `/skills` index, `/skills/:skill` calculator (`canMatch` restricts it to the 18 calculator slugs), `/xp-calculator` (`?skill=&level=&xp=`), `/xp-table`, `/guides` and three guides (`prayer-altar-xp`, `farming-patches`, `skilling-outfits`), `/faq`, `/about`, `/contact`, `/privacy`, `/terms`, `/not-found` and `**`. Titles and descriptions come from `core/seo` (`SeoTitleStrategy` reads `data.seo`).

### Directory structure (`src/app/`)

- `core/content/` generated text (`skill-overview.ts`, `skill-summaries.ts`, `format.ts`) and hand-written per-skill copy (`skill-content.ts`).
- `core/data/` skill registry (`skills.ts`), nav lists (`site-nav.ts`), the snapshot loader and `snapshots/*.json`.
- `core/seo/` `site.config.ts` (site URL, name, publisher ID, issue tracker, empty `contactEmail`), `SeoService`, `SeoTitleStrategy`, per-skill SEO resolvers.
- `core/services/` `player-state` (hiscores, saved quest ticks), `player` (hiscore lookup), `lookup-error` (why a lookup failed), `skill-data`, `skill-snapshot.store/resolver`, `grand-exchange`, `image` and `icon-cache` (run-time icons, never committed), `theme`, `skill-selection-state`.
- `core/xp/xp-table.ts` the XP table and level/XP helpers; `core/xp/xp-input.ts` the pure parse/clamp/derive logic for typed levels and XP and for `?level=&xp=` links (XP wins over a level that disagrees), shared by the XP calculator and the skill-page goal card; `core/pricing/ge-tax.ts` the Grand Exchange tax the table applies. `core/pricing/output-item.ts` is the one rule for which item a row produces (`outputItemId`, else `itemId` only with no ingredients and where `itemId` is a product); the methods table, `skill-overview.ts` and `scripts/verify-prerender.mjs` (mirrored there) all use it, so a row with no output item has no Output or Profit figure.
- `features/` one folder per page: `home`, `skills/skill-calculator` (shell: goal card, skills rail, ad slot, overview), `skills/<skill>` (18 components; each renders its bonus panels and the table), `skills/skill-overview`, `skills/farming/patch-group-table`, `skills-index`, `xp-calculator`, `xp-table`, `guides/*`, `pages/*`, `not-found`.
- `shared/components/` `site-header`, `site-footer`, `breadcrumbs`, `icon` (inline SVGs), `skill-actions-table` (methods table), `quest-panel`, `outfit-bonus-panel`, `ad-slot`.
- `src/styles/` global partials: `_tokens` (colours, spacing, dark theme), `_base`, `_typography`, `_forms`, `_tables`, `_components` (panels, filter bar, cards), `_utilities`, `_breakpoints`.

### UI conventions

- Colours and spacing come from the tokens in `_tokens.scss` (`--color-*`, `--space-*`); the old names (`--bg-color`...) are aliases. Light/dark follows the system or `data-theme` on `<html>` (set by `ThemeService`, with a pre-paint script in `index.html`).
- Panels are native `<details class="panel"><summary>` (see `_components.scss`), never a click-handler `div`. No inline `style=` attributes except computed values.
- Sortable table headings contain a real `<button>` and the sorted heading carries `aria-sort`. Locked states are never shown by opacity alone: quest-locked rows get a lock icon and "Needs {quest}".
- Interactive targets are at least 44px; focus rings come from `:focus-visible`; heading levels never skip (h1, h2, h3).
- Use the `Icon` component for glyphs instead of text characters.

### Ads

`shared/components/ad-slot` renders one AdSense display unit. Slot IDs live in `src/environments/environment*.ts` (`ads.skillSlotId`, `homeSlotId`, `guideSlotId`). **Anything that is not all digits (the placeholder `XXXXXXXXXX`) renders nothing and reserves no space**, and the verify script fails the build if a placeholder build contains an `<ins class="adsbygoogle">` or an "Advertisement" label. With numeric IDs the unit is a fixed-size responsive one (320x100, 468x60 from 500px, 728x90 from 800px) whose wrapper reserves exactly that height; hydration is skipped for it. Placements: below the methods table on skill pages, after the calculator grid on the home page, after the first table on the three guides; at most one per page. Never in the header or footer, next to navigation or filters, or on `/not-found`, `/contact`, `/privacy` and `/terms` (the verify script checks the last rule once IDs are numeric). The publisher ID is in `site.config.ts` and `index.html`; `public/ads.txt` holds the matching line.

### Environments (`src/environments/`)

- `environment.ts` (production): `apiBaseUrl: '/api'`
- `environment.development.ts`: `apiBaseUrl: 'http://localhost:5023/api'`

## Production Deployment

Multi-stage Docker build:

1. **Build stage**: the Red Hat hardened Node 26 image (`hi/nodejs:26-builder`) runs `npm run build` (compile, prerender, verify)
2. **Runtime stage**: OpenResty (nginx + Lua, the slim `openresty:alpine` image with `lua-resty-http` copied in from a throwaway `alpine-fat` stage) serves the prerendered files and acts as BFF proxy

The Lua layer intercepts `/api/*` requests, fetches a GCP Service Account identity token from the metadata server (cached 55 min in shared memory), injects it as a Bearer token, and forwards the request to the upstream Cloud Run API service. The `API_URL` env var is set at runtime to the API Cloud Run service URL.

Infrastructure is managed with OpenTofu (open-source Terraform). CI/CD runs via two GitHub Actions workflows:

- `docker-build-push.yml` — builds and pushes image to GCP Artifact Registry on push to `main`
- `deploy.yml` — runs OpenTofu to update the Cloud Run service (requires manual approval for production)

## Git Workflow

Before making any changes, always start from a fresh branch off latest main:

```bash
git checkout main
git pull
git fetch --prune
git checkout -b feature/your-feature-name
```

- Work on feature branches (`feature/my-fix`), then open a PR to `main`
- Never push directly to `main` or merge PRs — the repo owner handles review and merge
- Conventional commit prefixes: `feat:`, `fix:`, `chore:`, `docs:`, `refactor:`
- To clean up stale local branches after remote branches are deleted: `git fetch --prune` removes stale remote-tracking refs; then `git branch -d <branch>` to delete the local copy

## Code Style

- Prettier: 100-char print width, single quotes (`.prettierrc`)
- SCSS for all styles; 2-space indentation (`.editorconfig`)
- LF line endings (`.gitattributes`)
- TypeScript strict mode enabled with `noImplicitOverride`, `noImplicitReturns`, `noFallthroughCasesInSwitch`, `noPropertyAccessFromIndexSignature`
