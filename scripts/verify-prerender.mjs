#!/usr/bin/env node
// Asserts that the prerendered output in dist/osrs-calc-ui/browser is crawler-ready.
// Exits non-zero (listing every failure) when any assertion fails.
import { readdir, readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SITE_URL = 'https://osrscalctool.com';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const browserDir = path.join(root, 'dist', 'osrs-calc-ui', 'browser');
const snapshotsDir = path.join(root, 'src', 'app', 'core', 'data', 'snapshots');

const failures = [];
const check = (ok, message) => {
  if (!ok) failures.push(message);
};

const exists = (p) =>
  stat(p).then(
    () => true,
    () => false,
  );
const read = (rel) => readFile(path.join(browserDir, rel), 'utf8');

async function htmlFiles(dir, rel = '') {
  const found = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const childRel = `${rel}${entry.name}`;
    if (entry.isDirectory())
      found.push(...(await htmlFiles(path.join(dir, entry.name), `${childRel}/`)));
    else if (entry.name.endsWith('.html')) found.push(childRel);
  }
  return found;
}

const decode = (s) =>
  s
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
const firstMatch = (html, re) => (html.match(re)?.[1] ?? '').trim();
const titleOf = (html) => decode(firstMatch(html, /<title>([^<]*)<\/title>/i));
const descriptionOf = (html) =>
  decode(firstMatch(html, /<meta\s+name="description"\s+content="([^"]*)"/i));
const canonicalOf = (html) =>
  firstMatch(html, /<link\s+rel="canonical"\s+href="([^"]*)"/i) ||
  firstMatch(html, /<link\s+href="([^"]*)"\s+rel="canonical"/i);
const count = (html, re) => (html.match(re) ?? []).length;

/** Removes the transferred-state script so content checks cannot pass from serialised data. */
const withoutState = (html) =>
  html.replace(/<script\b[^>]*\bid="ng-state"[^>]*>[\s\S]*?<\/script>/gi, '');

/** Attribute map of every `<tag ...>` in the html (double-quoted or bare attribute values). */
function tags(html, tag) {
  return [...html.matchAll(new RegExp(`<${tag}\\b([^>]*)>`, 'gi'))].map((m) =>
    Object.fromEntries(
      [...m[1].matchAll(/([\w:-]+)(?:="([^"]*)")?/g)].map(([, k, v]) => [k.toLowerCase(), v ?? '']),
    ),
  );
}
const metaContents = (html, key, value) =>
  tags(html, 'meta')
    .filter((attrs) => attrs[key] === value)
    .map((attrs) => attrs.content ?? '');
const robotsOf = (html) => metaContents(html, 'name', 'robots');
const h1Of = (html) => textOf(firstMatch(withoutState(html), /<h1(?:\s[^>]*)?>([^]*?)<\/h1>/i));

/** Visible text of an html fragment: tags and comments removed, common entities decoded, spaces collapsed. */
function textOf(fragment) {
  return decode(
    fragment
      .replace(/<!--[^]*?-->/g, '')
      .replace(/<[^>]+>/g, ' ')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&nbsp;/g, ' ')
      .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code))),
  )
    .replace(/\s+/g, ' ')
    .trim();
}
const wordCount = (text) => text.split(/\s+/).filter(Boolean).length;
const stripBlocks = (html, tag) => html.replace(new RegExp(`<${tag}\\b[^]*?</${tag}>`, 'gi'), ' ');
const hrefs = (html) =>
  [...withoutState(html).matchAll(/<a\b[^>]*?\bhref="([^"]*)"/gi)].map((m) => decode(m[1]));

if (!(await exists(browserDir))) {
  console.error(`Build output not found at ${browserDir}; run ng build first.`);
  process.exit(1);
}

const slugs = (await readdir(snapshotsDir))
  .filter((f) => f.endsWith('.json') && !['meta.json', 'skills-summary.json'].includes(f))
  .map((f) => f.replace(/\.json$/, ''))
  .sort();
check(slugs.length === 18, `expected 18 skill snapshots, found ${slugs.length}`);

// Static text files
for (const file of ['ads.txt', 'robots.txt', 'sitemap.xml']) {
  check(await exists(path.join(browserDir, file)), `${file} is missing`);
}
if (await exists(path.join(browserDir, 'ads.txt'))) {
  const ads = (await read('ads.txt')).trim();
  check(
    ads === 'google.com, pub-8643064861827878, DIRECT, f08c47fec0942fa0',
    `ads.txt has unexpected content: ${ads}`,
  );
  check(!/<html/i.test(ads), 'ads.txt contains HTML');
}
if (await exists(path.join(browserDir, 'robots.txt'))) {
  const robots = await read('robots.txt');
  check(/^User-agent: \*/m.test(robots), 'robots.txt has no User-agent line');
  check(robots.includes(`Sitemap: ${SITE_URL}/sitemap.xml`), 'robots.txt has no Sitemap line');
  check(!/Disallow:\s*\/api/i.test(robots), 'robots.txt must not disallow /api');
}

// Pages
const infoRoutes = [
  'skills',
  'xp-calculator',
  'xp-table',
  'guides',
  'guides/prayer-altar-xp',
  'guides/farming-patches',
  'guides/skilling-outfits',
  'faq',
  'about',
  'contact',
  'privacy',
  'terms',
];
const pages = [
  'index.html',
  ...slugs.map((s) => `skills/${s}/index.html`),
  ...infoRoutes.map((r) => `${r}/index.html`),
];
const h1s = new Map();
const titles = new Map();
const descriptions = new Map();
for (const page of pages) {
  if (!(await exists(path.join(browserDir, page)))) {
    check(false, `${page} is missing`);
    continue;
  }
  const html = await read(page);
  const url =
    page === 'index.html' ? `${SITE_URL}/` : `${SITE_URL}/${page.replace(/\/index\.html$/, '')}`;
  const title = titleOf(html);
  const description = descriptionOf(html);
  check(
    !!title && !title.includes('OsrsCalcUi'),
    `${page}: missing or default <title> ("${title}")`,
  );
  check(!!description, `${page}: missing meta description`);
  check(
    canonicalOf(html) === url,
    `${page}: canonical is "${canonicalOf(html)}", expected "${url}"`,
  );
  const body = withoutState(html);
  check(
    count(body, /<h1[\s>]/gi) === 1,
    `${page}: expected exactly one <h1>, found ${count(body, /<h1[\s>]/gi)}`,
  );
  if (titles.has(title)) failures.push(`${page}: <title> duplicates ${titles.get(title)}`);
  if (descriptions.has(description))
    failures.push(`${page}: description duplicates ${descriptions.get(description)}`);
  titles.set(title, page);
  descriptions.set(description, page);
  const h1 = h1Of(html);
  check(!!h1, `${page}: empty <h1>`);
  if (h1s.has(h1)) failures.push(`${page}: <h1> "${h1}" duplicates ${h1s.get(h1)}`);
  h1s.set(h1, page);
  check(!robotsOf(html).some((c) => /noindex/i.test(c)), `${page}: must not be noindex`);
  if (page.startsWith('skills/') && slugs.includes(page.split('/')[1])) {
    const slug = page.split('/')[1];
    const snapshot = JSON.parse(await readFile(path.join(snapshotsDir, `${slug}.json`), 'utf8'));
    const methods = snapshot.actions.length;
    check(
      new RegExp(`\\b${methods} [A-Za-z ]+ training methods\\b`).test(description),
      `${page}: description does not contain the method count (${methods}): "${description}"`,
    );
    // Quests are mentioned only for skills whose data has some, and a level range is not shown for
    // prayer (its level column is not presented as a Prayer level; see skill-content.ts).
    const hasQuests =
      snapshot.quests.length > 0 || snapshot.actions.some((x) => x.questRequirement);
    check(
      /quest/i.test(description) === hasQuests,
      `${page}: description ${hasQuests ? 'omits' : 'mentions'} quests: "${description}"`,
    );
    check(
      /\bfrom level \d/.test(description) === (slug !== 'prayer'),
      `${page}: description ${slug === 'prayer' ? 'shows' : 'lacks'} a level range: "${description}"`,
    );
  }
}

// Site shell (Phase 3): landmarks, footer links, JSON-LD, internal links
// Minimum words of paragraph prose per skill page (outside tables, lists and the shared boilerplate).
// This number is a heuristic, not a Google requirement. It was lowered from 250 to 240 on purpose, after
// the rotated sentence wordings were removed: those added words without telling the reader anything new.
// The intended way to add substance to a short page is the per-skill `editorial` field in
// `src/app/core/content/skill-content.ts`, written by the site owner. Pages under
// EDITORIAL_CANDIDATE_WORDS are printed on every run as candidates for it.
const MIN_SKILL_WORDS = 240;
const EDITORIAL_CANDIDATE_WORDS = 300;
const RANKING_WORDS = /\b(best|fastest|quickest|optimal)\b/gi;
// The Notes column of the methods table shows the data's own notes verbatim. A few of them contain a
// ranking word (e.g. agility.json: "Marks of grace; best at 90+"). They are not edited here, so those
// exact strings (and only those) are exempt from the check below; the report lists them.
const dataNotesWithRankingWords = new Set();
for (const slug of slugs) {
  const snap = JSON.parse(await readFile(path.join(snapshotsDir, `${slug}.json`), 'utf8'));
  for (const action of snap.actions)
    if (action.notes && new RegExp(RANKING_WORDS.source, 'i').test(action.notes))
      dataNotesWithRankingWords.add(action.notes);
}
if (dataNotesWithRankingWords.size)
  console.log(
    `ranking-word check exempts these data notes verbatim: ${[...dataNotesWithRankingWords].map((n) => `"${n}"`).join(', ')}`,
  );
const footerRequired = [
  ...slugs.map((slug) => `/skills/${slug}`),
  '/about',
  '/contact',
  '/privacy',
  '/terms',
  '/xp-table',
  '/faq',
];
const prerenderedPaths = new Set(
  (await htmlFiles(browserDir))
    .filter((file) => file === 'index.html' || file.endsWith('/index.html'))
    .map((file) => (file === 'index.html' ? '/' : `/${file.replace(/\/index\.html$/, '')}`)),
);
const jsonLdOf = (html) =>
  [...html.matchAll(/<script\b[^>]*type="application\/ld\+json"[^>]*>([^]*?)<\/script>/gi)].map(
    (m) => {
      try {
        return JSON.parse(m[1]);
      } catch {
        return null;
      }
    },
  );
for (const page of pages) {
  if (!(await exists(path.join(browserDir, page)))) continue;
  const html = await read(page);
  const body = withoutState(html);
  for (const tag of ['header', 'main', 'footer']) {
    check(
      count(body, new RegExp(`<${tag}[\\s>]`, 'gi')) === 1,
      `${page}: expected exactly one <${tag}>`,
    );
  }
  check(count(body, /<nav[\s>]/gi) >= 1, `${page}: no <nav>`);
  check(/<a\b[^>]*href="#main"/.test(body), `${page}: no skip link`);
  const footer = body.match(/<footer[\s>][^]*?<\/footer>/i)?.[0] ?? '';
  const footerLinks = new Set(hrefs(footer));
  for (const required of footerRequired) {
    check(footerLinks.has(required), `${page}: footer has no link to ${required}`);
  }
  // This site never ranks methods: no "best"/"fastest"/"quickest"/"optimal" anywhere in <main>.
  let main = textOf(body.match(/<main\b[^]*?<\/main>/i)?.[0] ?? '');
  for (const note of dataNotesWithRankingWords) main = main.split(note).join(' ');
  for (const m of main.matchAll(RANKING_WORDS)) {
    const around = main.slice(Math.max(0, m.index - 40), m.index + m[0].length + 40);
    check(false, `${page}: <main> uses a ranking word "${m[0]}": "...${around}..."`);
  }
  // Wordings that were found to be untrue of the table: quest-locked methods are listed (locked), not
  // "held back", and the column heading is "Actions needed".
  check(
    !/held back/i.test(main),
    `${page}: <main> says a method is "held back"; the table lists locked methods`,
  );
  check(
    !/Actions Needed/.test(main),
    `${page}: <main> says "Actions Needed"; the column heading is "Actions needed"`,
  );
  // Every internal link must land on a prerendered page (a missing index.html is a 404 behind nginx).
  for (const href of new Set(hrefs(body))) {
    if (!href.startsWith('/') || href.startsWith('//')) continue;
    const target = href.split(/[?#]/)[0].replace(/(.)\/$/, '$1') || '/';
    if (/\.\w+$/.test(target)) continue; // assets such as favicon.ico
    check(prerenderedPaths.has(target), `${page}: link to ${href} has no prerendered page`);
  }
  // Breadcrumbs: every page except the home page carries a BreadcrumbList; the home page a WebSite.
  const ld = jsonLdOf(html).filter(Boolean);
  const types = ld
    .flatMap((entry) => (Array.isArray(entry) ? entry : [entry]))
    .map((e) => e['@type']);
  check(jsonLdOf(html).every(Boolean), `${page}: invalid JSON-LD`);
  if (page === 'index.html') check(types.includes('WebSite'), 'index.html: no WebSite JSON-LD');
  else check(types.includes('BreadcrumbList'), `${page}: no BreadcrumbList JSON-LD`);
}

// Information pages (Phase 4)
const pageBodies = new Map();
for (const route of infoRoutes) {
  const file = `${route}/index.html`;
  if (await exists(path.join(browserDir, file)))
    pageBodies.set(route, withoutState(await read(file)));
}
for (const [route, body] of pageBodies) {
  check(
    wordCount(textOf(stripBlocks(stripBlocks(body, 'header'), 'footer'))) >= 100,
    `${route}: fewer than 100 words of content`,
  );
}
const privacy = textOf(pageBodies.get('privacy') ?? '');
for (const needle of ['Google', 'cookies', 'google.com/settings/ads', 'aboutads.info']) {
  check((pageBodies.get('privacy') ?? '').includes(needle), `privacy: missing "${needle}"`);
}
check(
  /osrs-theme/.test(privacy) &&
    /osrs-player-state/.test(privacy) &&
    /osrs-icon-cache/.test(privacy),
  'privacy: does not name the storage keys',
);
check(
  count(pageBodies.get('xp-table') ?? '', /<tr[\s>]/gi) >= 99 + 1,
  'xp-table: fewer rows than levels 1-99 plus a header',
);
check(
  (pageBodies.get('xp-table') ?? '').includes('13,034,431'),
  'xp-table: level 99 XP (13,034,431) not found',
);
{
  // Prayer guide: every bone and ash appears
  const prayerSnap = JSON.parse(await readFile(path.join(snapshotsDir, 'prayer.json'), 'utf8'));
  const html = pageBodies.get('guides/prayer-altar-xp') ?? '';
  const missing = prayerSnap.actions
    .filter((a) => a.category !== 'Ensouled Head')
    .filter((a) => !html.includes(`>${a.name}<`));
  check(
    missing.length === 0,
    `guides/prayer-altar-xp: missing items ${missing.map((a) => a.name).join(', ')}`,
  );
  const farmSnap = JSON.parse(await readFile(path.join(snapshotsDir, 'farming.json'), 'utf8'));
  const farm = pageBodies.get('guides/farming-patches') ?? '';
  const locations = Object.values(farmSnap.farmingPatches).flat().length;
  check(
    count(farm, /<tr[\s>]/gi) >= locations + farmSnap.actions.length,
    'guides/farming-patches: fewer rows than patches plus crops',
  );
  const outfits = pageBodies.get('guides/skilling-outfits') ?? '';
  for (const slug of slugs) {
    const snap = JSON.parse(await readFile(path.join(snapshotsDir, `${slug}.json`), 'utf8'));
    if (snap.outfit)
      check(
        outfits.includes(snap.outfit.outfitName),
        `guides/skilling-outfits: "${snap.outfit.outfitName}" missing`,
      );
  }
}

// Per-skill prose: generated overview text, excluding tables and the shared "how it works" boilerplate
const introParagraphs = new Map();
const wordReport = [];
const skillParagraphs = new Map();
for (const slug of slugs) {
  const file = `skills/${slug}/index.html`;
  if (!(await exists(path.join(browserDir, file)))) continue;
  const body = withoutState(await read(file));
  const overview = body.match(/<app-skill-overview\b[^]*?<\/app-skill-overview>/i)?.[0];
  if (!overview) {
    check(false, `${file}: no skill overview rendered`);
    continue;
  }
  // Remove the boilerplate (the "how it works" section and the FAQ entry that is the same on every page:
  // their opening tags carry the data-boilerplate attribute) and tables.
  // The attribute must not become a way to hide per-skill text from the measurements below: outside the
  // how-it-works section a page has exactly one flagged heading and one flagged paragraph, and the
  // paragraph is the level 99 answer, which is worded the same on every page.
  const boilerplateSections = [...overview.matchAll(/<section\b[^>]*data-boilerplate[^>]*>/gi)].map(
    (m) => m[0],
  );
  check(
    boilerplateSections.length === 1 &&
      /\baria-labelledby="overview-how"/.test(boilerplateSections[0]),
    `${file}: expected exactly one data-boilerplate <section>, and it must be the how-it-works section (aria-labelledby="overview-how"); found ${JSON.stringify(boilerplateSections)}`,
  );
  const outsideHowItWorks = overview.replace(
    /<section\b[^>]*data-boilerplate[^>]*>[^]*?<\/section>/i,
    ' ',
  );
  const flagged = (tag) =>
    [
      ...outsideHowItWorks.matchAll(
        new RegExp(`<${tag}\\b[^>]*data-boilerplate[^>]*>([^]*?)</${tag}>`, 'gi'),
      ),
    ].map((m) => textOf(m[1]));
  const [flaggedHeadings, flaggedParagraphs] = [flagged('h4'), flagged('p')];
  check(
    flaggedHeadings.length === 1 && flaggedParagraphs.length === 1,
    `${file}: expected exactly one data-boilerplate <h4> and one <p> outside the how-it-works section, found ${flaggedHeadings.length} and ${flaggedParagraphs.length}`,
  );
  check(
    /^How much XP is needed for level 99 in \w+\?$/.test(flaggedHeadings[0] ?? ''),
    `${file}: the data-boilerplate heading is not the level 99 question: "${flaggedHeadings[0]}"`,
  );
  check(
    /^[\d,]+ XP in total\. Level 98 takes [\d,]+ XP, so the last level alone adds [\d,]+ XP\.$/.test(
      flaggedParagraphs[0] ?? '',
    ),
    `${file}: the data-boilerplate paragraph is not the level 99 answer: "${flaggedParagraphs[0]}"`,
  );
  const unique = overview
    .replace(/<section\b[^>]*data-boilerplate[^>]*>[^]*?<\/section>/i, ' ')
    .replace(/<(h4|p)\b[^>]*data-boilerplate[^>]*>[^]*?<\/\1>/gi, ' ')
    .replace(/<table\b[^]*?<\/table>/gi, ' ');
  const words = wordCount(textOf(unique));
  const paragraphWords = wordCount(
    [...unique.matchAll(/<p\b[^>]*>([^]*?)<\/p>/gi)].map((m) => textOf(m[1])).join(' '),
  );
  wordReport.push(`${slug}=${words}/${paragraphWords}`);
  skillParagraphs.set(
    slug,
    [...unique.matchAll(/<p\b[^>]*>([^]*?)<\/p>/gi)].map((m) => textOf(m[1])),
  );
  check(
    paragraphWords >= MIN_SKILL_WORDS,
    `${file}: only ${paragraphWords} words of paragraph prose outside tables and lists (need ${MIN_SKILL_WORDS})`,
  );
  const intro = textOf([...unique.matchAll(/<p\b[^>]*>([^]*?)<\/p>/gi)][0]?.[1] ?? '');
  check(intro.length > 40, `${file}: no intro paragraph`);
  if (introParagraphs.has(intro))
    failures.push(`${file}: intro duplicates ${introParagraphs.get(intro)}`);
  introParagraphs.set(intro, file);
  // Scoped to the overview: the footer links /faq on every page, so a whole-page search proves nothing.
  check(count(overview, /<a\b[^>]*href="\/faq"/gi) >= 1, `${file}: overview does not link to /faq`);
}
console.log(`skill prose words (all text / paragraph text only): ${wordReport.join(' ')}`);
const editorialCandidates = [...skillParagraphs]
  .map(([slug, paragraphs]) => [slug, wordCount(paragraphs.join(' '))])
  .filter(([, paragraphWords]) => paragraphWords < EDITORIAL_CANDIDATE_WORDS)
  .sort((a, b) => a[1] - b[1]);
console.log(
  `candidates for owner-written editorial (under ${EDITORIAL_CANDIDATE_WORDS} paragraph words, floor ${MIN_SKILL_WORDS}): ${editorialCandidates.map(([slug, w]) => `${slug}=${w}`).join(' ') || 'none'}`,
);

// Boilerplate across pages: with skill names and numbers masked, the share of a page's paragraph
// words that sit in sentences found verbatim on 10 or more other skill pages must stay small. Fixed
// explanations belong in the shared "How this calculator works" section, which is excluded above.
const MAX_SHARED_SHARE = 0.2;
const SHARED_ON_PAGES = 10;
const maskNames = new RegExp(
  `\\b(${slugs.map((slug) => slug[0].toUpperCase() + slug.slice(1)).join('|')})\\b`,
  'gi',
);
const maskSentence = (sentence) => sentence.replace(maskNames, 'SKILL').replace(/\d[\d,.]*/g, '#');
const sentencesOf = (paragraphs) =>
  paragraphs.flatMap((p) => p.split(/(?<=[.!?])\s+/)).filter(Boolean);
const pagesWith = new Map();
for (const paragraphs of skillParagraphs.values())
  for (const masked of new Set(sentencesOf(paragraphs).map(maskSentence)))
    pagesWith.set(masked, (pagesWith.get(masked) ?? 0) + 1);
const sharedReport = [];
for (const [slug, paragraphs] of skillParagraphs) {
  const sentences = sentencesOf(paragraphs);
  const total = sentences.reduce((sum, x) => sum + wordCount(x), 0);
  const shared = sentences
    .filter((x) => pagesWith.get(maskSentence(x)) - 1 >= SHARED_ON_PAGES)
    .reduce((sum, x) => sum + wordCount(x), 0);
  sharedReport.push(
    `${slug}=${total ? Math.round((1000 * shared) / total) / 10 : 0}% (headroom ${Math.floor(MAX_SHARED_SHARE * total - shared)} words)`,
  );
  check(
    total > 0 && shared / total <= MAX_SHARED_SHARE,
    `skills/${slug}: ${shared} of ${total} paragraph words are in sentences repeated on ${SHARED_ON_PAGES}+ other skill pages (limit ${MAX_SHARED_SHARE * 100}%); write this skill's editorial text in src/app/core/content/skill-content.ts, do not lower the limit or reword generated sentences`,
  );
}
console.log(
  `share of paragraph words in sentences shared with ${SHARED_ON_PAGES}+ other skill pages: ${sharedReport.join(' ')}`,
);

// Methods table: every method in a skill's snapshot is a row of the prerendered table (quest-locked ones
// included, marked with a lock and the quest's name), so a crawler sees the full list.
const rowHeaderTexts = (body) => {
  const table =
    body.match(/<table\b[^>]*class="[^"]*methods-table[^"]*"[^]*?<\/table>/i)?.[0] ?? '';
  const tbody = table.match(/<tbody[^]*?<\/tbody>/i)?.[0] ?? '';
  return [...tbody.matchAll(/<th\b[^>]*scope="row"[^>]*>([^]*?)<\/th>/gi)].map((m) => ({
    text: textOf(m[1]),
    lock: /quest-tag--locked/.test(m[1]),
  }));
};
/** The cell texts of one methods-table column, found by its heading (null when there is no such heading). */
const methodColumn = (table, heading) => {
  const thead = table.match(/<thead[^]*?<\/thead>/i)?.[0] ?? '';
  const headings = [...thead.matchAll(/<th\b[^>]*>([^]*?)<\/th>/gi)].map((m) => textOf(m[1]));
  const at = headings.findIndex((text) => text.startsWith(heading));
  if (at < 1) return null;
  const tbody = table.match(/<tbody[^]*?<\/tbody>/i)?.[0] ?? '';
  // The method name is a row header, so body cells sit one position behind the headings.
  return [...tbody.matchAll(/<tr\b[^]*?<\/tr>/gi)].map(
    (row) =>
      [...row[0].matchAll(/<td\b[^>]*>([^]*?)<\/td>/gi)].map((m) => textOf(m[1]))[at - 1] ?? '',
  );
};
for (const slug of slugs) {
  const file = `skills/${slug}/index.html`;
  if (!(await exists(path.join(browserDir, file)))) continue;
  const body = withoutState(await read(file));
  const snapshot = JSON.parse(await readFile(path.join(snapshotsDir, `${slug}.json`), 'utf8'));
  const headers = rowHeaderTexts(body);
  check(
    headers.length === snapshot.actions.length,
    `${file}: the methods table has ${headers.length} rows, the snapshot ${snapshot.actions.length} methods`,
  );
  const unused = [...headers];
  for (const action of snapshot.actions) {
    const at = unused.findIndex((h) =>
      action.questRequirement
        ? h.text.startsWith(`${action.name} `) &&
          h.text.endsWith(`Needs ${action.questRequirement}`) &&
          h.lock
        : h.text === action.name,
    );
    check(
      at >= 0,
      `${file}: no table row for "${action.name}"${action.questRequirement ? ` (locked, needs ${action.questRequirement})` : ''}`,
    );
    if (at >= 0) unused.splice(at, 1);
  }
  const table = body.match(/<table\b[^>]*methods-table[^]*?<\/table>/i)?.[0] ?? '';
  const sortable = [...table.matchAll(/<th\b[^>]*scope="col"[^>]*>\s*<button\b/gi)].length;
  // The five columns every table has (Method, XP, Actions needed, Category, Lvl req) are sortable, and so
  // is every other column heading except the plain "Materials" one.
  const columnHeadings = [...table.matchAll(/<th\b[^>]*scope="col"[^>]*>([^]*?)<\/th>/gi)].map(
    (m) => textOf(m[1]),
  );
  const unsortable = columnHeadings.filter((text) => text === 'Materials').length;
  check(
    sortable >= 5 && sortable === columnHeadings.length - unsortable,
    `${file}: expected <button> sort headings in the methods table, found ${sortable} of ${columnHeadings.length} column headings`,
  );
  check(
    !/class="[^"]*\bsortable\b/.test(table),
    `${file}: a heading is still a click-on-th sortable`,
  );
  check(
    count(table, /\baria-sort="ascending"/g) === 1,
    `${file}: expected exactly one aria-sort="ascending" heading`,
  );
  // A table whose XP (or Actions needed) column is a dash on every row has lost its key figure. Farming
  // once did: its entries carry totalXp, not experience.
  for (const heading of ['XP', 'Actions needed']) {
    const cells = methodColumn(table, heading);
    check(cells !== null, `${file}: no "${heading}" column in the methods table`);
    if (cells)
      check(
        cells.some((text) => /\d/.test(text)),
        `${file}: the "${heading}" column is a dash on all ${cells.length} rows`,
      );
  }
  // Price columns, by the data of each skill. Which row has an output item to price is one rule, mirrored
  // here from src/app/core/pricing/output-item.ts (this script cannot import TypeScript): change both
  // together. Where no row has an output item (farming's seeds, prayer's bones and firemaking's logs,
  // which are their own ingredients, magic's bolts) there is no Output or Profit column and no tax
  // sentence; a cost-only table keeps Materials, Mat cost, GP/XP and Total.
  {
    const headingTexts = [
      ...(table.match(/<thead[^]*?<\/thead>/i)?.[0] ?? '').matchAll(/<th\b[^>]*>([^]*?)<\/th>/gi),
    ].map((m) => textOf(m[1]));
    const has = (heading) => headingTexts.some((text) => text.startsWith(heading));
    const NON_PRODUCT_ITEMS = [
      { skill: 'farming' },
      { skill: 'hunter', category: 'Birdhouse' },
      { skill: 'magic', category: 'Enchant Bolt' },
    ];
    const itemIsProduct = (a) =>
      !NON_PRODUCT_ITEMS.some(
        (rule) =>
          rule.skill === slug && (rule.category === undefined || rule.category === a.category),
      );
    const outputItemId = (a) =>
      a.outputItemId ??
      ((a.ingredients ?? []).length === 0 && itemIsProduct(a)
        ? (a.itemId ?? undefined)
        : undefined);
    const priced = snapshot.actions.some((a) => outputItemId(a) != null);
    const costed = snapshot.actions.some((a) => (a.ingredients ?? []).length > 0);
    const expected = {
      Materials: costed,
      'Mat cost': costed,
      Output: priced,
      Profit: priced && costed,
      'GP/XP': priced || costed,
      Total: priced || costed,
      Members: snapshot.actions.some((a) => a.members != null),
      Notes: snapshot.actions.some((a) => !!a.notes),
    };
    for (const [heading, shown] of Object.entries(expected))
      check(
        has(heading) === shown,
        `${file}: the methods table ${shown ? 'is missing' : 'should not have'} a "${heading}" column`,
      );
    // The how-it-works text describes only what the page has: it names the Notes column only where the
    // table has one, and the Completed Quests panel only where a method is quest-locked.
    check(
      !/Notes column/.test(textOf(body)) || has('Notes'),
      `${file}: the page text mentions the Notes column, but the methods table has no "Notes" heading`,
    );
    check(
      !/Completed Quests panel/.test(textOf(body)) ||
        snapshot.actions.some((a) => !!a.questRequirement),
      `${file}: the page text mentions the Completed Quests panel, but no method needs a quest`,
    );
    // The page text may say methods "name an item the table looks up a price for" only where a row has an
    // output item, and never calls an item a "Grand Exchange item": the data marks some of them untradeable.
    check(
      priced || !/names? an item the table looks up a price for/.test(textOf(body)),
      `${file}: the page says methods name an item the table looks up a price for, but no row has an output item`,
    );
    check(
      !/Grand Exchange item/.test(textOf(body)),
      `${file}: the page calls an item a "Grand Exchange item"; say that the table looks up a price for it`,
    );
    // The tax sentence in the intro describes the Output column, so it is there exactly when that column is.
    const methodsSection =
      body.match(/<section\b[^>]*aria-labelledby="methods-heading"[^]*?<\/section>/i)?.[0] ?? '';
    check(methodsSection !== '', `${file}: no methods section`);
    check(
      /Output prices have the Grand Exchange tax taken off\./.test(textOf(methodsSection)) ===
        has('Output'),
      `${file}: the Grand Exchange tax sentence must be in the methods intro exactly when the table has an "Output" column (column: ${has('Output')})`,
    );
  }
  check(!/Back to Hiscores/i.test(body), `${file}: still has a "Back to Hiscores" button`);
  check(
    !/panel-toggle-header|collapsible-panel/.test(body),
    `${file}: old click-div panel markup is still rendered`,
  );
  check(
    count(body, /<details[\s>]/gi) === count(body, /<summary[\s>]/gi),
    `${file}: every <details> needs exactly one <summary>`,
  );
}
{
  const mining = withoutState(await read('skills/mining/index.html'));
  check(mining.includes('Runite ore'), 'skills/mining: "Runite ore" not found in prerendered HTML');
  check(
    /Lead ore[^]*?Needs Perilous Moons/.test(textOf(mining)),
    'skills/mining: the quest-locked "Lead ore" row does not name its quest',
  );
}

// Heading order: inside <main> no heading may be more than one level deeper than the one before it
// (h1 -> h2 -> h3), on every page.
for (const page of pages) {
  if (!(await exists(path.join(browserDir, page)))) continue;
  const main = withoutState(await read(page)).match(/<main\b[^]*?<\/main>/i)?.[0] ?? '';
  let previous = 0;
  for (const m of main.matchAll(/<h([1-6])\b[^>]*>([^]*?)<\/h\1>/gi)) {
    const level = Number(m[1]);
    check(
      level <= previous + 1,
      `${page}: heading order jumps from h${previous} to h${level} ("${textOf(m[2]).slice(0, 50)}")`,
    );
    previous = level;
  }
}

// Ad slots: with the placeholder slot IDs in src/environments no page may render a unit, an
// "Advertisement" label or any reserved space; with numeric IDs units appear only on the pages that
// are meant to carry them (home, skill pages, guides), never on the not-found, contact, privacy or
// terms pages.
{
  const slotIds = [];
  for (const file of ['environment.ts', 'environment.development.ts']) {
    const env = await readFile(path.join(root, 'src', 'environments', file), 'utf8');
    for (const m of env.matchAll(/(\w+SlotId):\s*'([^']*)'/g)) slotIds.push(m[2]);
  }
  check(
    slotIds.length >= 6,
    `expected the slot IDs in both environment files, found ${slotIds.length}`,
  );
  const allPlaceholders = slotIds.every((id) => !/^\d+$/.test(id));
  const adPages = [
    'index.html',
    ...slugs.map((slug) => `skills/${slug}/index.html`),
    'guides/prayer-altar-xp/index.html',
    'guides/farming-patches/index.html',
    'guides/skilling-outfits/index.html',
  ];
  // Pages that must never carry an ad, whatever the slot IDs are. /about and /faq are named on purpose:
  // they are navigation and policy-like pages, not content pages.
  const neverAdPages = [
    'about/index.html',
    'faq/index.html',
    'contact/index.html',
    'privacy/index.html',
    'terms/index.html',
    'not-found/index.html',
  ];
  for (const file of neverAdPages) {
    check(await exists(path.join(browserDir, file)), `${file}: expected a prerendered page`);
  }
  for (const file of await htmlFiles(browserDir)) {
    const body = withoutState(await read(file));
    const units = count(body, /<ins\s[^>]*class="[^"]*adsbygoogle/gi);
    if (allPlaceholders) {
      check(
        units === 0,
        `${file}: has an <ins class="adsbygoogle"> although the slot IDs are placeholders`,
      );
      check(
        !/class="ad-slot/.test(body) && !/>Advertisement</.test(body),
        `${file}: reserves ad space although the slot IDs are placeholders`,
      );
    } else {
      check(units <= 2, `${file}: ${units} ad units (at most 2 per page)`);
      if (!adPages.includes(file)) check(units === 0, `${file}: must not carry an ad unit`);
    }
    if (neverAdPages.includes(file)) {
      check(
        units === 0 && !/>Advertisement</.test(body),
        `${file}: must never carry an ad unit or an "Advertisement" label`,
      );
    }
  }
  if (!allPlaceholders) {
    // The home page unit comes after the "How it works" section, not straight after the link-card grid.
    const home = withoutState(await read('index.html'));
    const unit = home.search(/<ins\s[^>]*class="[^"]*adsbygoogle/i);
    const how = home.search(/id="home-how"/);
    check(
      unit >= 0 && how >= 0 && unit > how,
      'index.html: the ad unit is not after the "How it works" section',
    );
  }
  console.log(
    `ad slots: ${allPlaceholders ? 'placeholder IDs, none rendered' : 'numeric IDs, checked placement'}`,
  );
}

// 404 page
const notFoundPath = path.join(browserDir, 'not-found/index.html');
if (await exists(notFoundPath)) {
  const nf = await read('not-found/index.html');
  const nfBody = withoutState(nf);
  const robots = robotsOf(nf);
  check(
    robots.length === 1 && /\bnoindex\b/i.test(robots[0]),
    `not-found/index.html: expected one robots meta containing noindex, found ${JSON.stringify(robots)}`,
  );
  check(!canonicalOf(nf), 'not-found/index.html must not have a canonical link');
  check(
    metaContents(nf, 'property', 'og:url').length === 0,
    'not-found/index.html must not have og:url',
  );
  check(count(nfBody, /<h1[\s>]/gi) === 1, 'not-found/index.html: expected exactly one <h1>');
} else {
  check(false, 'not-found/index.html is missing');
}

// Sitemap lists every page except not-found
if (await exists(path.join(browserDir, 'sitemap.xml'))) {
  const sitemap = await read('sitemap.xml');
  const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  const expected = (await htmlFiles(browserDir))
    .filter((f) => f.endsWith('/index.html') || f === 'index.html')
    .map((f) => f.replace(/index\.html$/, '').replace(/\/$/, ''))
    .filter((rel) => rel !== 'not-found')
    .map((rel) => (rel === '' ? `${SITE_URL}/` : `${SITE_URL}/${rel}`))
    .sort();
  check(
    JSON.stringify([...locs].sort()) === JSON.stringify(expected),
    `sitemap.xml URLs differ from prerendered pages.\n  sitemap: ${locs.length}\n  pages:   ${expected.length}`,
  );
  check(!locs.some((l) => l.includes('not-found')), 'sitemap.xml must not list not-found');
}

// Every HTML file carries the AdSense loader and none is the old empty shell
for (const file of await htmlFiles(browserDir)) {
  const html = await read(file);
  check(
    /pagead2\.googlesyndication\.com\/pagead\/js\/adsbygoogle\.js\?client=ca-pub-8643064861827878/.test(
      html,
    ),
    `${file}: AdSense script missing`,
  );
  check(!html.includes('OsrsCalcUi'), `${file}: still contains "OsrsCalcUi"`);
}

if (failures.length > 0) {
  console.error(`verify-prerender: ${failures.length} failure(s)`);
  for (const f of failures) console.error(`  - ${f}`);
  process.exit(1);
}
console.log(
  `verify-prerender: OK (${pages.length} pages checked plus not-found, sitemap, ads.txt, robots.txt)`,
);
