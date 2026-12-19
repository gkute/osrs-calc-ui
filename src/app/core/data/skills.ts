export interface SkillInfo {
  /** Lower-case URL slug, e.g. `mining`. */
  slug: string;
  /** Display name as used by the hiscores, e.g. `Mining`. */
  name: string;
  /** True when the site has a calculator page for this skill. */
  hasCalculator: boolean;
}

/** Skill names in hiscore order (mirrors `SkillsController.SkillNames` in the API). */
const HISCORE_SKILL_NAMES = [
  'Overall',
  'Attack',
  'Defence',
  'Strength',
  'Hitpoints',
  'Ranged',
  'Prayer',
  'Magic',
  'Cooking',
  'Woodcutting',
  'Fletching',
  'Fishing',
  'Firemaking',
  'Crafting',
  'Smithing',
  'Mining',
  'Herblore',
  'Agility',
  'Thieving',
  'Slayer',
  'Farming',
  'Runecrafting',
  'Hunter',
  'Construction',
  'Sailing',
];

/** Slugs of the skills that have a calculator page (alphabetical). */
export const calculatorSlugs: readonly string[] = [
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

export const skills: readonly SkillInfo[] = HISCORE_SKILL_NAMES.map((name) => {
  const slug = name.toLowerCase();
  return { slug, name, hasCalculator: calculatorSlugs.includes(slug) };
});

export function isCalculatorSlug(slug: string | null | undefined): boolean {
  return !!slug && calculatorSlugs.includes(slug);
}

/**
 * Calculators whose snapshot carries an outfit (or the goldsmith gauntlets). A spec checks this list
 * against the snapshots, so it cannot silently drift when the data is re-synced.
 */
export const outfitSlugs: readonly string[] = [
  'firemaking',
  'fishing',
  'mining',
  'smithing',
  'woodcutting',
];
