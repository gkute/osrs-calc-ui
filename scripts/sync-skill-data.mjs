#!/usr/bin/env node
// Fetches the static skill tables from the API and writes them to
// src/app/core/data/snapshots/*.json so pages can be prerendered without the API.
//
// Usage: node scripts/sync-skill-data.mjs [--base http://localhost:5023/api] [--delay 250]
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Keep in sync with `calculatorSlugs` in src/app/core/data/skills.ts (the source of truth for
// which skills have a calculator page); the scripts cannot import TypeScript directly.
const SLUGS = [
  'agility',
  'construction',
  'cooking',
  'crafting',
  'farming',
  'firemaking',
  'fishing',
  'fletching',
  'herblore',
  'hunter',
  'magic',
  'mining',
  'prayer',
  'runecrafting',
  'sailing',
  'smithing',
  'thieving',
  'woodcutting',
];

function arg(name, fallback) {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : fallback;
}

const base = arg('base', 'http://localhost:5023/api').replace(/\/+$/, '');
const delayMs = Number(arg('delay', '250'));
if (!Number.isFinite(delayMs) || delayMs < 0 || delayMs > 60_000) {
  console.error(
    `Invalid --delay "${arg('delay', '250')}": expected a number of milliseconds between 0 and 60000.`,
  );
  process.exit(1);
}
const REQUEST_TIMEOUT_MS = 15_000;
const outDir = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '..',
  'src',
  'app',
  'core',
  'data',
  'snapshots',
);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let requests = 0;

/** GET json; returns null on 404 (= "none"), throws on any other failure. */
async function getJson(route) {
  if (requests++ > 0) await sleep(delayMs);
  const res = await fetch(`${base}${route}`, {
    headers: { Accept: 'application/json' },
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`GET ${route} -> HTTP ${res.status}`);
  const type = res.headers.get('content-type') ?? '';
  if (!type.includes('json')) throw new Error(`GET ${route} -> unexpected content-type "${type}"`);
  return res.json();
}

/** Recursively drops null properties (the API serialises absent optionals as null). */
function stripNulls(value) {
  if (Array.isArray(value)) return value.map(stripNulls);
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value)
        .filter(([, v]) => v !== null)
        .map(([k, v]) => [k, stripNulls(v)]),
    );
  }
  return value;
}

async function write(file, data) {
  await writeFile(path.join(outDir, file), JSON.stringify(data, null, 2) + '\n', 'utf8');
}

// Fetch everything first and only write once every request has succeeded, so a failure part-way
// through can never leave a half-updated snapshot set on disk.
const files = new Map(); // file name -> data
const summary = {};
for (const slug of SLUGS) {
  const actions = await getJson(`/skills/${slug}/actions`);
  if (!actions || actions.length === 0) throw new Error(`No actions returned for ${slug}`);
  const quests = (await getJson(`/skills/${slug}/quests`)) ?? [];
  const outfit = (await getJson(`/skills/${slug}/outfit`)) ?? null;

  const snapshot = {
    skill: slug,
    actions: stripNulls(actions),
    quests,
    outfit: stripNulls(outfit),
  };
  if (slug === 'farming') {
    const patches = await getJson('/skills/farming/patches');
    if (!patches) throw new Error('No farming patches returned');
    snapshot.farmingPatches = stripNulls(patches);
  }
  if (slug === 'prayer') {
    const bonuses = await getJson('/skills/prayer/bonuses');
    if (!bonuses) throw new Error('No prayer bonuses returned');
    snapshot.prayerBonuses = stripNulls(bonuses);
  }
  files.set(`${slug}.json`, snapshot);

  const levels = snapshot.actions.map((a) => a.levelRequired);
  const members = snapshot.actions.filter((a) => a.members).length;
  summary[slug] = {
    methodCount: snapshot.actions.length,
    categories: [...new Set(snapshot.actions.map((a) => a.category).filter(Boolean))].sort(),
    minLevel: Math.min(...levels),
    maxLevel: Math.max(...levels),
    membersCount: members,
    freeCount: snapshot.actions.length - members,
    quests,
    outfitName: snapshot.outfit?.outfitName ?? null,
  };
  console.log(`${slug}: ${snapshot.actions.length} actions, ${quests.length} quests`);
}
files.set('skills-summary.json', summary);
files.set('meta.json', { generatedAt: new Date().toISOString(), source: base });

await mkdir(outDir, { recursive: true });
for (const [file, data] of files) await write(file, data);
console.log(`Done: ${requests} requests, ${files.size} files written to ${outDir}`);
