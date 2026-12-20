import summaries from '../data/snapshots/skills-summary.json';
import { calculatorSlugs } from '../data/skills';
import { countOf, joinList, listWithMore } from './format';
import { showsLevelRange } from './skill-content';

export interface SkillSummary {
  methodCount: number;
  categories: string[];
  minLevel: number;
  maxLevel: number;
  membersCount: number;
  freeCount: number;
  quests: string[];
  outfitName: string | null;
}

const byslug = summaries as unknown as Record<string, SkillSummary>;

export function skillSummary(slug: string): SkillSummary | undefined {
  return byslug[slug.toLowerCase()];
}

/** e.g. "41 methods, levels 1 to 92"; just the count where the skill's levels are not shown as a range. */
export function methodsLine(slug: string): string {
  const s = skillSummary(slug);
  if (!s) return '';
  if (!showsLevelRange(slug)) return countOf(s.methodCount, 'method');
  const range =
    s.minLevel === s.maxLevel ? `level ${s.minLevel}` : `levels ${s.minLevel} to ${s.maxLevel}`;
  return `${countOf(s.methodCount, 'method')}, ${range}`;
}

/**
 * e.g. "Categories include Ore, Gem, Essence and 2 more.". `listWithMore` prints `max + 1` items in
 * full rather than end on "and 1 more", so up to `max + 1` categories are a complete list.
 */
export function describeCategories(categories: readonly string[], max = 4): string {
  if (categories.length === 0) return '';
  return categories.length <= max + 1
    ? `Categories: ${joinList(categories)}.`
    : `Categories include ${listWithMore(categories, max)}.`;
}

export function categoriesLine(slug: string, max = 4): string {
  return describeCategories(skillSummary(slug)?.categories ?? [], max);
}

/** Slugs of the skills the summary file describes, in calculator order. */
export const summarisedSlugs: readonly string[] = calculatorSlugs.filter((slug) => !!byslug[slug]);
