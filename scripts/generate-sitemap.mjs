#!/usr/bin/env node
// Writes sitemap.xml listing every prerendered page (dist/osrs-calc-ui/browser/**/index.html),
// excluding the 404 page.
import { readdir, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SITE_URL = 'https://osrscalctool.com';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const browserDir = path.join(root, 'dist', 'osrs-calc-ui', 'browser');
const EXCLUDED = new Set(['not-found']);

async function walk(dir, rel = '') {
  const found = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      found.push(...(await walk(path.join(dir, entry.name), `${rel}${entry.name}/`)));
    } else if (entry.name === 'index.html') {
      found.push(rel);
    }
  }
  return found;
}

export function toUrl(rel) {
  return rel === '' ? `${SITE_URL}/` : `${SITE_URL}/${rel.replace(/\/$/, '')}`;
}

export function buildSitemap(rels) {
  const urls = rels
    .filter((rel) => !EXCLUDED.has(rel.replace(/\/$/, '')))
    .map(toUrl)
    .sort();
  const body = urls.map((u) => `  <url>\n    <loc>${u}</loc>\n  </url>`).join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</urlset>\n`;
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  await stat(browserDir).catch(() => {
    console.error(`Build output not found at ${browserDir}; run ng build first.`);
    process.exit(1);
  });
  const rels = await walk(browserDir);
  const xml = buildSitemap(rels);
  await writeFile(path.join(browserDir, 'sitemap.xml'), xml, 'utf8');
  console.log(`sitemap.xml: ${(xml.match(/<loc>/g) ?? []).length} URLs`);
}
