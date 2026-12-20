# OSRS Calc Tool (UI)

The front end of [osrscalctool.com](https://osrscalctool.com): free Old School RuneScape skill calculators. Look up a player on the hiscores, pick a skill and see the XP and the number of actions between your level and a goal for every training method in the data, with Grand Exchange prices where a method has materials or an output.

Angular 22 (standalone components, signals), hand-written SCSS with design tokens, Vitest. The site is **prerendered at build time** and served as static files by OpenResty on Cloud Run behind Cloudflare. A separate API repository provides the hiscore lookup, prices and icons.

## Getting started

```bash
npm ci
npm start        # http://localhost:4200, proxies /api to http://localhost:5023
```

Skill tables are bundled with the app, so calculator pages render without the API. Player lookups, prices and icons need the API on port 5023.

## Commands

| Command             | What it does                                                                                 |
| ------------------- | -------------------------------------------------------------------------------------------- |
| `npm start`         | Dev server                                                                                   |
| `npm test`          | Unit tests (Vitest) in watch mode                                                            |
| `npm run test:ci`   | Unit tests once                                                                              |
| `npm run build`     | Production build, prerender every route, write `sitemap.xml`, then run the verify gates      |
| `npm run data:sync` | Re-fetch the skill data snapshots from the API (`--base https://osrscalctool.com/api` works) |

## How the site is built

- **Prerendering.** `src/app/app.routes.server.ts` prerenders `skills/:skill` for each of the 18 calculator slugs and every other static route. Production serves files only: a route that is not prerendered to `<route>/index.html` returns 404, so a new page has to be a static, lazy-loaded route with a title and `data.seo`. Unknown URLs get a real 404 page (`noindex`).
- **Data snapshots.** Static skill tables live in `src/app/core/data/snapshots/*.json` (generated, do not edit by hand) and are loaded through a route resolver, so they are present on the server and in the browser. Prices, hiscores and item/skill icons are run-time API calls and are skipped during prerender. No game icons are committed.
- **Generated page text.** Each calculator page explains its own data (counts, categories, level bands, quests, outfits, milestones, FAQs) with text built in `src/app/core/content/skill-overview.ts` from the snapshot and the XP table only. There is one wording per statement, no ranking claims and no hand-typed game facts. Per-skill hand-written copy goes in the empty `editorial` field of `src/app/core/content/skill-content.ts`.
- **Verify gates.** `scripts/verify-prerender.mjs` fails the build when a page lacks a unique title, description, canonical or `<h1>`; when a skill page has too little prose or too many shared sentences; when the methods table misses a method of the snapshot; when a heading level is skipped; when an internal link has no page; and when an ad unit is rendered while the slot IDs are placeholders. See `CLAUDE.md` for the full list.
  - **After `npm run data:sync`.** The shared-sentence gate (20% of a page's paragraph words) has little room on magic (2 words) and thieving (4), so a sync can fail the build. The fix is to write that skill's `editorial` text in `src/app/core/content/skill-content.ts`, not to lower the limit or reword generated sentences.
- **Design.** Tokens in `src/styles/_tokens.scss` give a light and a dark theme (system preference or the header switch). Layout, panels (native `<details>`), the sortable methods table, 44 px touch targets, visible focus and reduced-motion support are in the global partials and shared components.

## Ads

AdSense is loaded from `src/index.html`; `public/ads.txt` carries the publisher line. Ad units are placed by `shared/components/ad-slot`, with slot IDs in `src/environments/environment*.ts` (`skillSlotId`, `homeSlotId`, `guideSlotId`). While an ID is the placeholder `XXXXXXXXXX`, nothing is rendered and no space is reserved. Enter the numeric IDs once the AdSense account is approved; with numeric IDs a fixed-size responsive unit (320x100, 468x60, 728x90) with an "Advertisement" label appears below the methods table on skill pages, after the calculator grid on the home page and after the first table in each guide, and never on `/not-found`, `/contact`, `/privacy` or `/terms`.

## Directory structure

```
src/app/
  core/        content (generated text), data (skills, snapshots), seo, services, xp, pricing
  features/    home, skills (calculator shell, 18 skill components, overview), skills-index,
               xp-calculator, xp-table, guides, pages (about, contact, faq, privacy, terms), not-found
  shared/      components: site-header, site-footer, breadcrumbs, icon, skill-actions-table,
               quest-panel, outfit-bonus-panel, ad-slot
src/styles/    global SCSS partials (tokens, base, typography, forms, tables, components, utilities)
scripts/       sync-skill-data, generate-sitemap, verify-prerender
infra/         OpenTofu (Cloud Run, Cloudflare)
```

## Deployment

The `Dockerfile` builds with Node 26 on a Red Hat hardened image (`npm run build`) and serves `dist/osrs-calc-ui/browser` with OpenResty, which also proxies `/api/*` to the API with a service-account token. Pull requests run `npm run test:ci` and `npm run build`. Pushes to `main` build and push the image; the deploy workflow applies the OpenTofu configuration.

## AI Disclosure

This project was built with the assistance of AI (GitHub Copilot and Claude).
