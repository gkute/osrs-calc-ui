import { calculatorSlugs, skills } from './skills';
import meta from './snapshots/meta.json';

export interface NavLink {
  label: string;
  path: string;
}

export interface GuideInfo extends NavLink {
  /** One-line summary shown on the guides index. */
  summary: string;
}

/** The 18 calculators, alphabetical, as links to `/skills/{slug}`. */
export const calculatorLinks: readonly NavLink[] = calculatorSlugs.map((slug) => ({
  label: skills.find((s) => s.slug === slug)?.name ?? slug,
  path: `/skills/${slug}`,
}));

export const guides: readonly GuideInfo[] = [
  {
    label: 'Prayer altar XP',
    path: '/guides/prayer-altar-xp',
    summary:
      'Every bone and ash in the Prayer data multiplied by each altar and offering multiplier the calculator offers.',
  },
  {
    label: 'Farming patches',
    path: '/guides/farming-patches',
    summary:
      'The farming patch locations in the data, grouped by patch type with the level, quest and other-skill requirements.',
  },
  {
    label: 'Skilling outfits',
    path: '/guides/skilling-outfits',
    summary:
      'The skilling outfits and the goldsmith gauntlets: which pieces count, how much each adds, and the set bonus.',
  },
];

/** Site and policy pages linked from the footer. */
export const siteLinks: readonly NavLink[] = [
  { label: 'About', path: '/about' },
  { label: 'Contact', path: '/contact' },
  { label: 'Privacy policy', path: '/privacy' },
  { label: 'Terms of use', path: '/terms' },
  { label: 'XP table', path: '/xp-table' },
  { label: 'FAQ', path: '/faq' },
];

/** When the bundled skill data was last synced from the API (ISO timestamp) and its calendar date. */
export const dataGeneratedAt: string = meta.generatedAt;
export const dataUpdatedDate: string = meta.generatedAt.slice(0, 10);
export const dataSource: string = meta.source;
