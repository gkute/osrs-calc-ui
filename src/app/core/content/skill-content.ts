/**
 * Optional hand-written copy per skill (lower-case slug -> paragraphs), shown after the generated
 * overview. Intentionally empty: the site owner writes this. Never paste OSRS Wiki text here.
 */
export const skillEditorial: Readonly<Record<string, readonly string[]>> = {};

/**
 * Skills whose data does not present its level column as a level in that skill: the level shown for
 * a method is not described as a skill level, so it is not shown as a level range or a climb through
 * the skill (no "levels 1 to 93" in cards or meta descriptions, no level milestones).
 *
 * Prayer is the only one. Its API source groups the ensouled heads under the header "Ensouled heads
 * (Arceuus spellbook)", and nothing in the data states that their level is a Prayer level. Where
 * levels are shown for these skills the text says "the level listed in the data".
 */
export const levelColumnNotSkillLevel: ReadonlySet<string> = new Set(['prayer']);

/** True when the skill's levels can be shown as a skill level range. */
export function showsLevelRange(slug: string): boolean {
  return !levelColumnNotSkillLevel.has(slug.toLowerCase());
}
