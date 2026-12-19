import { skills } from '../data/skills';
import { SkillAction, SkillSnapshot } from '../models/osrs.models';
import { outputItemId } from '../pricing/output-item';
import { xpOf } from '../xp/action-xp';
import { MAX_VIRTUAL_LEVEL, MAX_XP, getXpForLevel } from '../xp/xp-table';
import { countOf, formatNumber, joinList, listWithMore, percentOf, shownIn } from './format';
import { showsLevelRange } from './skill-content';

/** A farming crop as the snapshot carries it: the guide shows its pre-formatted `growthTimeDisplay`. */
type FarmingCrop = SkillAction & { growthTimeDisplay?: string };

/** "106h 40m" -> 6400, "40m" -> 40, "2h" -> 120; anything else (including no text) -> null. */
export function minutesOf(display: string | undefined): number | null {
  const match = /^(?:(\d+)h)?\s*(?:(\d+)m)?$/.exec(display?.trim() ?? '');
  if (!match || (match[1] === undefined && match[2] === undefined)) return null;
  return Number(match[1] ?? 0) * 60 + Number(match[2] ?? 0);
}

export interface OverviewItem {
  /** Optional bold lead-in (e.g. a category or level band). */
  label?: string;
  text: string;
}

export interface OverviewSection {
  id: string;
  heading: string;
  paragraphs: string[];
  items: OverviewItem[];
}

export interface OverviewFaq {
  question: string;
  answer: string;
  /** True for an answer that is the same on every skill page; the page flags it like "How this calculator works". */
  boilerplate?: boolean;
}

export interface SkillOverview {
  slug: string;
  name: string;
  /** Opening paragraphs, shown under the section heading "About the {name} data". */
  intro: string[];
  sections: OverviewSection[];
  faqs: OverviewFaq[];
  /**
   * The "How this calculator works" paragraphs. Each sentence is a fixed wording, chosen by data (which
   * panels and columns the page has), so the page flags the section as boilerplate. Fixed explanations
   * of how the calculator behaves live here, stated once, so the per-skill sections only say what is
   * specific to the skill.
   */
  howItWorks: string[];
}

/** Width of a level band in the "methods by level band" list. */
export const BAND_SIZE = 20;
/** The highest level a band covers (the highest regular level in the XP table). */
const LAST_BAND_LEVEL = 99;
const MAX_EXAMPLES = 5;
const RANKING_WORDS = /\b(best|fast\w*|quick\w*|optimal|efficient|recommend\w*)\b/i;

/**
 * How many paragraphs mention each of `names` (a whole name, not part of a longer word). Quoted notes
 * are data, not mentions of a method ("Logs + sacred oil" says nothing about Logs), and the longest names
 * are matched first so that "Oak logs" counts for itself and not also for "Logs".
 */
export function mentionCounts(
  paragraphs: readonly string[],
  names: readonly string[],
): Map<string, number> {
  const longestFirst = [...new Set(names)].sort((a, b) => b.length - a.length);
  const counts = new Map<string, number>();
  for (const paragraph of paragraphs) {
    let rest = paragraph.replace(/“[^”]*”/g, '');
    for (const name of longestFirst) {
      const at = new RegExp(
        `(?<![\\w'])${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\w'])`,
        'g',
      );
      if (at.test(rest)) {
        counts.set(name, (counts.get(name) ?? 0) + 1);
        rest = rest.replace(at, '\u0000');
      }
    }
  }
  return counts;
}

/**
 * How the XP of a method is described. Farming has no single per-action figure, so it uses the
 * combined planting and harvest XP; where the method has no planting XP (compost, Hespori) that
 * would be wrong, so it is just "total XP".
 */
function xpPhraseFor(slug: string, method: SkillAction): string {
  if (slug !== 'farming') return 'XP per action';
  return (method.plantXp ?? 0) > 0 ? 'total XP (planting plus harvest)' : 'total XP';
}

function skillName(slug: string): string {
  return skills.find((s) => s.slug === slug)?.name ?? slug.charAt(0).toUpperCase() + slug.slice(1);
}

/** Highest XP first; ties go to the lower level, then the name, so the pick is deterministic. */
function byTopXp(a: SkillAction, b: SkillAction): number {
  return xpOf(b) - xpOf(a) || a.levelRequired - b.levelRequired || a.name.localeCompare(b.name);
}

function byLevel(a: SkillAction, b: SkillAction): number {
  return a.levelRequired - b.levelRequired || a.name.localeCompare(b.name);
}

function topMethod(actions: readonly SkillAction[]): SkillAction {
  return [...actions].sort(byTopXp)[0];
}

/** The methods of `list` that give exactly `xp`, in the order the data lists them. */
function givingXp(list: readonly SkillAction[], xp: number): SkillAction[] {
  return list.filter((a) => xpOf(a) === xp);
}

/** Who shares a figure: every name for up to three methods, otherwise the count and the first three. */
function sharedBy(tied: readonly SkillAction[]): string {
  const names = tied.map((a) => a.name);
  return names.length <= 3
    ? joinList(names)
    : `${formatNumber(names.length)} methods, among them ${joinList(names.slice(0, 3))}`;
}

/** A figure that more than one method gives: "30 XP, shared by Gold helmet and Gold bowl". */
function sharedFigure(tied: readonly SkillAction[]): string {
  return `${formatNumber(xpOf(tied[0]))} XP, shared by ${sharedBy(tied)}`;
}

/** The method behind a highest figure: "Gold bowl at 30 XP", or the shared figure when several tie. */
function methodAtXp(tied: readonly SkillAction[]): string {
  return tied.length === 1
    ? `${tied[0].name} at ${formatNumber(xpOf(tied[0]))} XP`
    : sharedFigure(tied);
}

function levelRange(min: number, max: number): string {
  return min === max ? `level ${min}` : `levels ${min} to ${max}`;
}

function groupBy<T>(items: readonly T[], key: (item: T) => string): Map<string, T[]> {
  const groups = new Map<string, T[]>();
  for (const item of items) {
    const k = key(item);
    groups.set(k, [...(groups.get(k) ?? []), item]);
  }
  return groups;
}

function medianLevel(actions: readonly SkillAction[]): number {
  const levels = actions.map((a) => a.levelRequired).sort((a, b) => a - b);
  return levels[Math.ceil(levels.length / 2) - 1];
}

/**
 * Builds the explanatory text for a skill page entirely from its snapshot and the XP table.
 * Every number in the output is interpolated; nothing here is training advice.
 */
export function buildSkillOverview(slug: string, snapshot: SkillSnapshot): SkillOverview {
  const name = skillName(slug);
  const actions = snapshot.actions;
  const n = actions.length;
  const farming = slug === 'farming';

  const categories = [...groupBy(actions, (a) => a.category || 'Other')].sort(([a], [b]) =>
    a.localeCompare(b),
  );
  const minLevel = Math.min(...actions.map((a) => a.levelRequired));
  const maxLevel = Math.max(...actions.map((a) => a.levelRequired));
  const atMax = actions.filter((a) => a.levelRequired === maxLevel).sort(byLevel);
  const atMin = actions.filter((a) => a.levelRequired === minLevel).sort(byLevel);
  const best = topMethod(actions);
  // Every method that gives the top figure; a tie is worded as a shared figure and names no single method.
  const tiedBest = givingXp(actions, xpOf(best));
  const singleTop = tiedBest.length === 1;
  const membersKnown = actions.some((a) => a.members !== undefined);
  const memberCount = actions.filter((a) => a.members === true).length;
  const freeMethods = actions.filter((a) => a.members === false).sort(byLevel);
  const gated = actions.filter((a) => a.questRequirement);
  /**
   * True for skills flagged in `skill-content.ts` as not presenting their level column as a level in
   * the skill (prayer). Their pages call it "the level listed in the data" and leave out the
   * milestones and the highest-requirement text.
   */
  const levelsUncertain = !showsLevelRange(slug);
  const xpForMax = getXpForLevel(maxLevel);
  const xp99 = getXpForLevel(99);

  // ---- Intro ----
  const countSentence =
    categories.length === 1
      ? `Our ${name} data lists ${countOf(n, 'training method')}, all in the ${categories[0][0]} category.`
      : `Our ${name} data covers ${countOf(n, 'training method')} across ${categories.length} categories: ${joinList(categories.map(([c]) => c))}.`;
  // A method that has both the top XP and the top level requirement is named once, in the sentence about
  // its XP, which says so. Where several methods share the top requirement and the top-XP one is among the
  // names given for it, the XP sentence just leaves out its "unlocks at level" clause.
  const topXpAndLevel = !levelsUncertain && minLevel !== maxLevel && xpOf(best) > 0 && singleTop;
  const soleTop = topXpAndLevel && atMax.length === 1 && atMax[0] === best;
  const sharedTop =
    topXpAndLevel &&
    atMax.length > 1 &&
    (atMax.length <= 3 ? atMax : atMax.slice(0, 2)).includes(best);
  const levelSentence = levelsUncertain
    ? `${formatNumber(atMin.length)} of the ${formatNumber(n)} methods ${atMin.length === 1 ? 'is' : 'are'} listed at level ${minLevel}. The highest level listed in the data is ${maxLevel}, for ${listWithMore(
        atMax.map((a) => a.name),
        2,
      )}.`
    : minLevel === maxLevel
      ? `Every one of them asks for level ${minLevel}.`
      : soleTop
        ? `The lowest level requirement is ${minLevel} and the highest is ${maxLevel}.`
        : `The lowest level requirement is ${minLevel} and the highest is ${maxLevel}, for ${listWithMore(
            atMax.map((a) => a.name),
            2,
          )}.`;
  const membersSentence = !membersKnown
    ? ''
    : memberCount === n
      ? `Every method is marked members-only.`
      : memberCount === 0
        ? `None of the methods is marked members-only.`
        : `${formatNumber(memberCount)} of the ${formatNumber(n)} methods ${memberCount === 1 ? 'is' : 'are'} marked members-only and ${formatNumber(n - memberCount)} ${n - memberCount === 1 ? 'is' : 'are'} not.`;

  const topSentence =
    xpOf(best) === 0
      ? `No ${name} method in our data gives any XP.`
      : !singleTop
        ? `The highest ${xpPhraseFor(slug, best)} in our data is ${sharedFigure(tiedBest)}.`
        : levelsUncertain
          ? `The highest ${xpPhraseFor(slug, best)} in our data is ${best.name} at ${formatNumber(xpOf(best))} XP, with level ${best.levelRequired} listed for it.`
          : soleTop
            ? `The highest ${xpPhraseFor(slug, best)} in our data is ${best.name} at ${formatNumber(xpOf(best))} XP, and it is also the method with the highest level requirement.`
            : sharedTop
              ? `The highest ${xpPhraseFor(slug, best)} in our data is ${best.name} at ${formatNumber(xpOf(best))} XP.`
              : `The highest ${xpPhraseFor(slug, best)} in our data is ${best.name} at ${formatNumber(xpOf(best))} XP, which unlocks at level ${best.levelRequired}.`;
  // Only methods that give XP and need no quest are offered as somewhere to begin, and the top-XP method is
  // not listed again: the sentence above already says it unlocks at the lowest level when it does.
  // (A tie names no single top method, so then no method is left out of this list.)
  const starts = atMin.filter(
    (a) => xpOf(a) > 0 && !a.questRequirement && !(singleTop && a === best),
  );
  const bestIsAtMin = singleTop && best.levelRequired === minLevel;
  const startSentence =
    atMin.length === n || levelsUncertain || starts.length === 0
      ? ''
      : `${bestIsAtMin ? '' : 'At the other end, '}${listWithMore(
          starts.map((a) => a.name),
          3,
        )} ${starts.length === 1 ? 'is' : 'are'} ${bestIsAtMin ? 'also ' : ''}available from level ${minLevel}.`;
  const questSentence = gated.length
    ? `${countOf(gated.length, 'method')} ${gated.length === 1 ? 'is' : 'are'} tied to a quest in the data.`
    : '';

  const intro = [
    [countSentence, levelSentence, membersSentence].filter(Boolean).join(' '),
    [topSentence, startSentence, questSentence].filter(Boolean).join(' '),
  ];

  const sections: OverviewSection[] = [];

  // ---- Categories ----
  // The size and level span of the categories, which the per-category list below does not compare.
  const categorySummary: string[] = [];
  if (categories.length > 1) {
    const sizes = categories.map(([, group]) => group.length);
    const biggest = Math.max(...sizes);
    const largest = categories.filter(([, group]) => group.length === biggest).map(([c]) => c);
    const spans = categories.map(([c, group]) => {
      const lo = Math.min(...group.map((a) => a.levelRequired));
      const hi = Math.max(...group.map((a) => a.levelRequired));
      return { category: c, lo, hi, span: hi - lo };
    });
    const widest = Math.max(...spans.map((x) => x.span));
    const widestOnes = spans.filter((x) => x.span === widest);
    const widestOne = widest > 0 && widestOnes.length === 1 ? widestOnes[0] : null;
    const levelWord = `${levelsUncertain ? 'listed ' : ''}levels`;
    const sentences: string[] = [];
    if (largest.length === 1 && widestOne?.category === largest[0]) {
      const size = `${formatNumber(biggest)} of the ${formatNumber(n)} methods`;
      const range = `${widestOne.lo} to ${widestOne.hi}`;
      sentences.push(
        `${largest[0]} is both the largest category, with ${size}, and the one that spans the widest range of ${levelWord} (${range}).`,
      );
    } else {
      sentences.push(
        largest.length === 1
          ? `${largest[0]} is the largest category, with ${formatNumber(biggest)} of the ${formatNumber(n)} methods.`
          : `${joinList(largest)} are the largest categories, tied at ${countOf(biggest, 'method')} each.`,
      );
      if (widestOne)
        sentences.push(
          `The widest range of ${levelWord} (${widestOne.lo} to ${widestOne.hi}) belongs to ${widestOne.category}.`,
        );
    }
    categorySummary.push(sentences.join(' '));
  }

  // How the Category filter works is stated once in the shared "How this calculator works" section.
  sections.push({
    id: 'categories',
    heading: `${name} methods by category`,
    paragraphs: categorySummary,
    items: categories.map(([category, group]) => {
      const lo = Math.min(...group.map((a) => a.levelRequired));
      const hi = Math.max(...group.map((a) => a.levelRequired));
      const top = topMethod(group);
      const noXp = xpOf(top) === 0;
      return group.length === 1
        ? {
            label: category,
            text: `a single method, ${top.name}, ${levelsUncertain ? `listed at level ${lo}` : `needing level ${lo}`}${noXp ? ', which gives no XP in the data.' : ` and giving ${formatNumber(xpOf(top))} XP.`}`,
          }
        : {
            label: category,
            text: `${countOf(group.length, 'method')} ${levelsUncertain ? 'listed at' : 'at'} ${levelRange(lo, hi)}. ${noXp ? 'The methods in this category give no XP in the data.' : `The highest ${xpPhraseFor(slug, top)} here is ${methodAtXp(givingXp(group, xpOf(top)))}.`}`,
          };
    }),
  });

  // ---- Level bands ----
  const bands: { lo: number; hi: number; group: SkillAction[] }[] = [];
  for (let lo = 1; lo <= LAST_BAND_LEVEL; lo += BAND_SIZE) {
    const hi = Math.min(lo + BAND_SIZE - 1, LAST_BAND_LEVEL);
    bands.push({
      lo,
      hi,
      group: actions.filter((a) => a.levelRequired >= lo && a.levelRequired <= hi),
    });
  }
  const filled = bands.filter((b) => b.group.length > 0);
  const empty = bands.filter((b) => b.group.length === 0 && b.lo >= minLevel && b.hi <= maxLevel);
  // "name at level N" rather than "name (N)", which doubled the brackets for names such as "Guam potion (unf)".
  const withLevel = (a: SkillAction) => `${a.name} at level ${a.levelRequired}`;
  const bandParagraphs: string[] = [];
  if (levelsUncertain)
    bandParagraphs.push(
      `The bands below use the level the data lists for each of the ${n} methods, as it is written there.`,
    );
  if (empty.length)
    bandParagraphs.push(
      `No method in the data ${levelsUncertain ? 'is listed' : 'unlocks'} at levels ${joinList(empty.map((b) => `${b.lo} to ${b.hi}`))}.`,
    );
  sections.push({
    id: 'level-bands',
    heading: `${name} methods by level band`,
    paragraphs: bandParagraphs,
    items: filled.map(({ lo, hi, group }) => {
      const top = topMethod(group);
      const sorted = [...group].sort(byLevel).map(withLevel);
      const label = `Levels ${lo} to ${hi}`;
      // No second colon after the label ("Levels 1 to 20: ..."), so the sentences below use commas.
      if (group.length === 1) {
        const lead = `${sorted[0]} is the only method ${levelsUncertain ? 'listed' : 'that unlocks'} here`;
        return {
          label,
          text: `${lead}${xpOf(top) === 0 ? ', and it gives no XP in the data.' : `, giving ${formatNumber(xpOf(top))} XP.`}`,
        };
      }
      const lead = `${formatNumber(group.length)} methods ${levelsUncertain ? 'are listed' : 'unlock'} here`;
      const highest =
        xpOf(top) === 0
          ? `${lead}, and none of them gives any XP in the data.`
          : `${lead}, and the highest ${xpPhraseFor(slug, top)} is ${methodAtXp(givingXp(group, xpOf(top)))}.`;
      const order =
        group.length <= MAX_EXAMPLES + 1
          ? 'In order of level they are'
          : `Starting with the lowest ${levelsUncertain ? 'listed level' : 'requirement'} they are`;
      return { label, text: `${highest} ${order} ${listWithMore(sorted, MAX_EXAMPLES)}.` };
    }),
  });

  // ---- Quests ----
  if (gated.length || snapshot.quests.length) {
    const byQuest = [...groupBy(gated, (a) => a.questRequirement as string)].sort(([a], [b]) =>
      a.localeCompare(b),
    );
    const ungated = snapshot.quests.filter((q) => !byQuest.some(([quest]) => quest === q));
    const paragraphs: string[] = [];
    // How a ticked quest unlocks methods is stated once in "How this calculator works".
    if (ungated.length) {
      paragraphs.push(
        farming
          ? `Of the quests listed for Farming, ${joinList(ungated)} ${ungated.length === 1 ? 'does' : 'do'} not gate a crop in our data. ${ungated.length === 1 ? 'It is' : 'They are'} used on the patch side: a patch location whose requirement names ${ungated.length === 1 ? 'it' : 'one of them'} only counts as accessible once the quest is ticked.`
          : `The panel also lists ${joinList(ungated)}, which ${ungated.length === 1 ? 'does' : 'do'} not gate a method in the table.`,
      );
    }
    sections.push({
      id: 'quests',
      heading: `Quests that affect ${name}`,
      paragraphs,
      items: byQuest.map(([quest, group]) => ({
        label: quest,
        // No colon and no brackets here: the label already ends in a colon and method names can end in brackets.
        text: `unlocks ${countOf(group.length, 'method')}, namely ${listWithMore(
          group.sort(byLevel).map((a) => a.name),
          5,
        )}.`,
      })),
    });
  }

  // ---- Outfit ----
  const outfit = snapshot.outfit;
  if (outfit) {
    const isGauntlets =
      outfit.pieces.length === 1 && outfit.pieces[0].bonusPercent === 0 && !!outfit.notes;
    if (isGauntlets) {
      sections.push({
        id: 'outfit',
        heading: `${outfit.outfitName}`,
        paragraphs: [
          `The ${name} data includes ${outfit.pieces[0].name.toLowerCase()} as an equipment option. The note attached to it reads “${outfit.notes}”. The calculator applies it to the Gold bar method only, and shows the adjusted figure next to the normal one when the option is ticked.`,
        ],
        items: [],
      });
    } else {
      const total =
        outfit.pieces.reduce((sum, p) => sum + p.bonusPercent, 0) + outfit.fullSetBonusPercent;
      sections.push({
        id: 'outfit',
        heading: `${outfit.outfitName} outfit bonus`,
        paragraphs: [
          `The ${name} calculator includes the ${outfit.outfitName} outfit, made up of ${countOf(outfit.pieces.length, 'piece')}.` +
            (outfit.fullSetBonusPercent > 0
              ? ` With all ${outfit.pieces.length} ${outfit.outfitName} pieces ticked, a set bonus of ${formatNumber(outfit.fullSetBonusPercent)}% is added, which makes ${formatNumber(Math.round(total * 100) / 100)}% in total.`
              : ''),
        ],
        items: outfit.pieces.map((p) => ({
          label: p.name,
          text: `adds ${formatNumber(p.bonusPercent)}%.`,
        })),
      });
    }
  }

  // ---- Prayer altar options ----
  if (snapshot.prayerBonuses?.length) {
    const options = snapshot.prayerBonuses;
    const multipliers = options.map((o) => o.multiplier);
    sections.push({
      id: 'prayer-bonuses',
      heading: 'Altar and offering multipliers',
      paragraphs: [
        `The Prayer calculator offers ${options.length} options that multiply the XP of bones and ashes, from ×${formatNumber(Math.min(...multipliers))} up to ×${formatNumber(Math.max(...multipliers))}. Ensouled heads are not affected by the multiplier. The prayer altar guide lists every combination.`,
      ],
      items: options.map((o) => ({ label: o.name, text: `×${formatNumber(o.multiplier)}.` })),
    });
  }

  // ---- Farming patches ----
  if (snapshot.farmingPatches) {
    const groups = [
      ['tree', snapshot.farmingPatches.treePatches],
      ['fruit tree', snapshot.farmingPatches.fruitTreePatches],
      ['herb', snapshot.farmingPatches.herbPatches],
      ['hardwood', snapshot.farmingPatches.hardwoodPatches],
      ['special', snapshot.farmingPatches.specialPatches],
    ] as const;
    sections.push({
      id: 'patches',
      heading: 'Farming patch locations',
      paragraphs: [
        `Alongside the crop list, the Farming data includes patch locations: ${joinList(groups.map(([label, list]) => `${list.length} ${label}`))} entries. The farming patches guide lists each location with its level, quest and other-skill requirements.`,
      ],
      items: [],
    });
  }

  // ---- Materials and prices ----
  // How prices, materials and the Notes column behave is stated once in "How this calculator works".
  const byLevelNames = (list: readonly SkillAction[]) => [...list].sort(byLevel).map((a) => a.name);
  const withIngredients = actions.filter((a) => (a.ingredients ?? []).length > 0);
  const withMaterials = withIngredients.length;
  const withOutput = withIngredients.filter((a) => outputItemId(slug, a) != null).length;
  // Notes are quoted as data, but never ones that rank methods ("best", "fastest"...): this site makes no such claims.
  const notes = [
    ...new Set(
      actions
        .filter((a) => a.notes && a.notes.length <= 60 && !RANKING_WORDS.test(a.notes))
        .map((a) => a.notes as string),
    ),
  ];
  // Examples are not near-duplicates of each other: a note is skipped when most of its words (the
  // smaller of the two notes) are in one already chosen, as with "50% chance with no ring of forging"
  // and "50% success without ring of forging".
  const noteWords = (text: string) => new Set(text.toLowerCase().match(/[\p{L}\p{N}%.]+/gu) ?? []);
  const nearlyTheSame = (a: string, b: string) => {
    const [wa, wb] = [noteWords(a), noteWords(b)];
    const shared = [...wa].filter((w) => wb.has(w)).length;
    return shared / Math.min(wa.size, wb.size) >= 0.6;
  };
  const noteExamples = notes
    .reduce<
      string[]
    >((chosen, t) => (chosen.some((c) => nearlyTheSame(c, t)) ? chosen : [...chosen, t]), [])
    .slice(0, 3);
  const noteCount = actions.filter((a) => a.notes).length;
  const dataParagraphs: string[] = [];
  const faqs: OverviewFaq[] = [];
  // Example names, and the names a FAQ lists, are only used where the name is not already in two
  // paragraphs of the page (counted by `mentionCounts`, which the spec uses too). The paragraphs are the
  // intro, those of the sections (the data-notes section holds `dataParagraphs`, so they are not added
  // again) and the FAQ answers. A method that shares its name with a category is not limited, as in the spec.
  const categoryNames = new Set(categories.map(([c]) => c));
  const methodNames = [...new Set(actions.map((a) => a.name))].filter(
    (nm) => !categoryNames.has(nm),
  );
  const pageParagraphs = () => [
    ...intro,
    ...sections.flatMap((x) => x.paragraphs),
    ...faqs.map((f) => f.answer),
  ];
  const roomIn = (counts: ReadonlyMap<string, number>, nm: string) => (counts.get(nm) ?? 0) < 2;
  const roomFor = (names: readonly string[]) => {
    const counts = mentionCounts(pageParagraphs(), methodNames);
    return names.every((nm) => roomIn(counts, nm));
  };
  // The optional "among them ..." clause of a data-notes paragraph. It is written after the FAQs, so a
  // FAQ that lists methods gets its names first.
  const amongThem = (list: readonly SkillAction[]) => {
    const counts = mentionCounts(pageParagraphs(), methodNames);
    const examples = byLevelNames(list)
      .filter((nm) => roomIn(counts, nm))
      .slice(0, 3);
    return examples.length ? `, among them ${joinList(examples)}` : '';
  };
  /** Index of the materials / Grand Exchange paragraph in `dataParagraphs`, filled in once the FAQs are known. */
  let amongIndex = -1;
  let amongList: readonly SkillAction[] = [];
  let amongText = (_examples: string): string => '';
  // The spread of the XP figures, ignoring methods that give none.
  const paying = actions.filter((a) => xpOf(a) > 0).sort(byTopXp);
  let spread = '';
  if (paying.length > 1 && xpOf(paying[0]) !== xpOf(paying[paying.length - 1])) {
    const ascending = [...paying].sort((a, b) => xpOf(a) - xpOf(b) || byLevel(a, b));
    const lowest = ascending[0];
    // One method: "2 XP, for Clay"; several at the same figure: "2 XP, shared by A and B".
    const lowTied = givingXp(actions, xpOf(lowest));
    const lowestFigure =
      lowTied.length === 1
        ? `${formatNumber(xpOf(lowest))} XP, for ${lowest.name}`
        : sharedFigure(lowTied);
    // Quartiles by position in the ranking. A statement says "a quarter" or "half" only when the counts
    // make that exactly true, otherwise "at least".
    const at = (fraction: number) => ascending[Math.floor((ascending.length - 1) * fraction)];
    const [mid, q1, q3] = [at(0.5), xpOf(at(0.25)), xpOf(at(0.75))];
    const count = ascending.length;
    if (count >= 4 && q1 < q3) {
      const midXp = xpOf(mid);
      const above = ascending.filter((a) => xpOf(a) > midXp).length;
      const below = ascending.filter((a) => xpOf(a) < midXp).length;
      const upperMid = ascending[Math.floor(count / 2)];
      // Half and half is only exactly true with an odd count and no other method at the middle figure.
      const halves =
        above === below && above + below + 1 === count
          ? `half the methods give more than ${formatNumber(midXp)} XP and half give less, with ${mid.name} in the middle`
          : count % 2 === 1
            ? `${mid.name} sits in the middle of the ranking at ${formatNumber(midXp)} XP`
            : `${mid.name} and ${upperMid.name} sit in the middle of the ranking, at ${
                xpOf(upperMid) === midXp
                  ? `${formatNumber(midXp)} XP each`
                  : `${formatNumber(midXp)} and ${formatNumber(xpOf(upperMid))} XP`
              }`;
      const lowQuarter = ascending.filter((a) => xpOf(a) <= q1).length * 4 === count;
      const highQuarter = ascending.filter((a) => xpOf(a) >= q3).length * 4 === count;
      spread = ` Measured as ${xpPhraseFor(slug, mid)}, ${halves}. ${lowQuarter ? 'A' : 'At least a'} quarter give ${formatNumber(q1)} XP or less and ${highQuarter ? 'a' : 'at least a'} quarter give ${formatNumber(q3)} XP or more.`;
    }
    // With a spread to describe, the top figure is left to the intro, which already states it.
    const missing =
      paying.length < n
        ? ` ${countOf(n - paying.length, 'method')} in the data ${n - paying.length === 1 ? 'is' : 'are'} listed without any XP and ${n - paying.length === 1 ? 'is' : 'are'} left out of ${spread ? 'this comparison' : 'that range'}.`
        : '';
    // The top figure is named in the intro, so the range gives only its number.
    dataParagraphs.push(
      spread
        ? `The lowest XP figure in the ${name} data is ${lowestFigure}.${missing}${spread}`
        : `The XP figures in the ${name} data run from ${lowestFigure}, up to ${formatNumber(xpOf(best))} XP.${missing}`,
    );
  }
  if (withMaterials > 0) {
    amongIndex = dataParagraphs.length;
    amongList = withIngredients;
    amongText = (examples) =>
      `For ${withMaterials === n && n > 1 ? `all ${n} methods` : countOf(withMaterials, 'method')}${examples}, the data lists the materials used per action` +
      (withOutput > 0
        ? `, and ${withOutput === withMaterials ? (withMaterials === 1 ? 'it' : 'all of them') : formatNumber(withOutput)} also ${withOutput === 1 ? 'names' : 'name'} the item that is produced.`
        : '.');
    dataParagraphs.push(amongText(''));
  } else if (actions.some((a) => outputItemId(slug, a) != null)) {
    // Only the rows with an output item under the shared rule (the one the methods table prices), so
    // not farming's seeds, hunter's bird houses or magic's bolts.
    const priced = actions.filter((a) => outputItemId(slug, a) != null);
    // The data's own notes mark some of these items "untradeable"; the sentence says only that the
    // table looks up a price for the item (not that it is on the Grand Exchange), and examples are
    // taken from rows whose note does not say untradeable where there are such rows.
    const tradeable = priced.filter((a) => !/untradeable/i.test(a.notes ?? ''));
    amongIndex = dataParagraphs.length;
    amongList = tradeable.length > 0 ? tradeable : priced;
    amongText = (examples) =>
      n === 1
        ? `The one method in the data names an item the table looks up a price for${examples.replace(/^, among them /, ': ')}.`
        : `${priced.length === n ? `All ${n} methods` : `${formatNumber(priced.length)} of the ${formatNumber(n)} methods`} in the data ${priced.length === 1 ? 'names' : 'name'} an item the table looks up a price for${examples}.`;
    dataParagraphs.push(amongText(''));
  }
  if (noteCount > 0) {
    dataParagraphs.push(
      `${noteCount === n && n > 1 ? `Every one of the ${n} methods carries` : `${countOf(noteCount, 'method')} carr${noteCount === 1 ? 'ies' : 'y'}`} a short note in the data${
        noteExamples.length
          ? `, for example ${listWithMore(
              noteExamples.map((t) => `“${t}”`),
              3,
            )}`
          : ''
      }.`,
    );
  }
  if (dataParagraphs.length) {
    sections.push({
      id: 'data-notes',
      heading: `What else the ${name} table shows`,
      paragraphs: dataParagraphs,
      items: [],
    });
  }

  // ---- XP milestones ----
  // The XP for the top level is stated here and nowhere else; the XP for level 99 only in the FAQ
  // (and here as a comparison when the top level is below 99).
  const median = medianLevel(actions);
  const medianXp = formatNumber(getXpForLevel(median));
  const medianSentence =
    median > minLevel && median > 1
      ? `At least half of the methods unlock by level ${median}, which takes ${medianXp} XP.`
      : '';
  // No method is named here: the intro and the level bands already do that. At level 99 only the
  // median sentence is left, since the FAQ states what level 99 takes.
  const percent = percentOf(xpForMax, xp99);
  const share = `${percent === 0 ? 'under 1' : `about ${percent}`}% of the ${formatNumber(xp99)} XP`;
  const maxSentence =
    maxLevel < 99
      ? `Reaching level ${maxLevel}, the highest requirement in the data, takes ${formatNumber(xpForMax)} XP in total, ${share} that level 99 needs.`
      : '';
  const milestoneParagraph = [maxSentence, medianSentence].filter(Boolean).join(' ');
  if (!levelsUncertain && milestoneParagraph) {
    sections.push({
      id: 'milestones',
      heading: `XP milestones for ${name} methods`,
      paragraphs: [milestoneParagraph],
      items: [],
    });
  }

  // ---- FAQs ----
  // At most 4 per page and, with the level 99 question that always comes last, at least 2 wherever the
  // data allows: the quest question (level range of the gated methods), the outfit question (bonus per
  // piece), the members question (names of the free methods), and, if none of those applied, one more
  // from the data. The answers use figures the sections only give item by item or not at all, but the
  // code does not check that against the page text; the spec limits how often a method name repeats.
  if (gated.length) {
    // The level range of the quest-gated methods and what the top one needs; the sections give the
    // counts and which methods each quest unlocks.
    const gatedLevels = gated.map((a) => a.levelRequired);
    const lowGated = Math.min(...gatedLevels);
    const highGated = Math.max(...gatedLevels);
    const topQuests = [
      ...new Set(
        gated.filter((a) => a.levelRequired === highGated).map((a) => a.questRequirement as string),
      ),
    ].sort();
    const atTop = gated.filter((a) => a.levelRequired === highGated).length;
    const levelWord = levelsUncertain ? 'listed levels' : 'level requirements';
    faqs.push({
      question: `Do any ${name} methods need a quest?`,
      answer:
        gated.length === 1
          ? `Yes, one method does. ${levelsUncertain ? 'Its listed level is' : 'Its level requirement is'} ${highGated}, and it needs ${joinList(topQuests)}.`
          : lowGated === highGated
            ? `Yes. Their ${levelWord} are all ${highGated}, and ${topQuests.length === 1 ? 'the quest involved is' : 'the quests involved are'} ${joinList(topQuests)}.`
            : `Yes. Their ${levelWord} run from ${lowGated} to ${highGated}, and ${atTop === 1 ? 'the one at' : 'those at'} ${highGated} ${atTop === 1 ? 'needs' : 'need'} ${joinList(topQuests)}.`,
    });
  }
  if (outfit) {
    const bonuses = outfit.pieces.map((p) => p.bonusPercent);
    const lowBonus = Math.min(...bonuses);
    const highBonus = Math.max(...bonuses);
    faqs.push({
      question: `Does the ${outfit.outfitName} bonus work in the ${name} calculator?`,
      answer:
        outfit.pieces.length === 1 && outfit.pieces[0].bonusPercent === 0
          ? `Yes, for the Gold bar method only. Every other method keeps its normal figure.`
          : `Yes. Tick the ${outfit.outfitName} pieces you own and the table adds their bonus to each method's XP. ${
              lowBonus === highBonus
                ? `Each piece adds ${formatNumber(lowBonus)}% on its own`
                : `A single piece adds between ${formatNumber(lowBonus)}% and ${formatNumber(highBonus)}%`
            }${outfit.fullSetBonusPercent > 0 ? ', and the set bonus only counts once every piece is ticked.' : '.'}`,
    });
  }
  /**
   * The names for a FAQ that lists methods: the whole list (cut after `max`) where every name written has
   * room on the page, otherwise three examples that do, or nothing if there are no three such names.
   */
  const listOrExamples = (list: readonly SkillAction[], max: number) => {
    const names = list.map((a) => a.name);
    if (roomFor(shownIn(names, max))) return { whole: true, text: listWithMore(names, max) };
    const examples = names.filter((nm) => roomFor([nm])).slice(0, 3);
    return examples.length === 3 && names.length > 3
      ? { whole: false, text: joinList(examples) }
      : null;
  };
  if (membersKnown && freeMethods.length && freeMethods.length < n && faqs.length < 3) {
    const listed = listOrExamples(freeMethods, 6);
    if (listed)
      faqs.push({
        question: `Which ${name} methods are not members-only?`,
        answer: `The data marks ${countOf(freeMethods.length, 'method')} as not members-only${listed.whole ? ':' : ', for example'} ${listed.text}.`,
      });
  }
  // A page with no FAQ yet gets one from the first of these the data can answer, so that with the
  // level 99 question it has at least two.
  if (faqs.length < 1) {
    const noXp = actions.filter((x) => xpOf(x) === 0).sort(byLevel);
    const listed = noXp.length > 0 && noXp.length < n ? listOrExamples(noXp, 6) : null;
    if (listed)
      faqs.push({
        question: `Which ${name} methods give no XP?`,
        answer: `The data lists ${countOf(noXp.length, 'method')} without any XP${listed.whole ? ':' : ', for example'} ${listed.text}.`,
      });
  }
  // The longest growth time, read from the display text ("106h 40m") the farming guide shows.
  if (faqs.length < 1 && farming) {
    const timed = (actions as FarmingCrop[])
      .map((a) => ({
        name: a.name,
        text: a.growthTimeDisplay ?? '',
        minutes: minutesOf(a.growthTimeDisplay),
      }))
      .filter((a) => a.minutes !== null)
      .sort(
        (a, b) => (b.minutes as number) - (a.minutes as number) || a.name.localeCompare(b.name),
      );
    const longest = timed.filter((a) => a.minutes === timed[0]?.minutes);
    if (timed.length > 0 && roomFor(shownIn(longest, 3).map((a) => a.name))) {
      faqs.push({
        question: `Which Farming crops take longest to grow in the data?`,
        answer: `${listWithMore(
          longest.map((a) => a.name),
          3,
        )} ${longest.length === 1 ? 'takes' : 'take'} longest, at ${timed[0].text}${longest.length === 1 ? '' : ' each'}.`,
      });
    }
  }
  // The level with the most methods is only news when it is not the lowest level, which the intro states.
  if (faqs.length < 1 && !levelsUncertain) {
    const atLevel = groupBy(actions, (x) => String(x.levelRequired));
    const most = Math.max(...[...atLevel.values()].map((g) => g.length));
    const levels = [...atLevel].filter(([, g]) => g.length === most);
    const names = (levels[0]?.[1] ?? []).sort(byLevel).map((x) => x.name);
    if (
      levels.length === 1 &&
      most > 1 &&
      Number(levels[0][0]) !== minLevel &&
      roomFor(names.slice(0, 3))
    ) {
      faqs.push({
        question: `Which level unlocks the most ${name} methods?`,
        answer: `Level ${levels[0][0]}, with ${formatNumber(most)} of the ${formatNumber(n)} methods, ${names.length <= 3 ? 'namely' : 'among them'} ${joinList(names.slice(0, 3))}.`,
      });
    }
  }
  const xp98 = getXpForLevel(98);
  const [total99, upTo98, last] = [xp99, xp98, xp99 - xp98].map(formatNumber);
  faqs.push({
    question: `How much XP is needed for level 99 in ${name}?`,
    answer: `${total99} XP in total. Level 98 takes ${upTo98} XP, so the last level alone adds ${last} XP.`,
    // The same on every page, so it is shared content and not counted as per-skill prose.
    boilerplate: true,
  });

  // The "among them" clause comes last, with the names the FAQs did not need.
  if (amongIndex >= 0) dataParagraphs[amongIndex] = amongText(amongThem(amongList));

  // ---- How it works (boilerplate) ----
  // The same for every page except where a sentence is about something the page does not have: the quest
  // and outfit panels, the price columns and the Notes column, as the methods table and the panels decide.
  const hasQuestPanel = gated.length > 0 || snapshot.quests.length > 0;
  const outfitAddsBonus = !!outfit && outfit.pieces.some((p) => p.bonusPercent > 0);
  const hasMaterials = withMaterials > 0;
  const hasOutput = actions.some((a) => outputItemId(slug, a) != null);
  const panelSentences = [
    gated.length > 0
      ? 'Where a method needs a quest, the table treats it as locked until you tick that quest in the Completed Quests panel.'
      : '',
    hasQuestPanel
      ? 'Quest ticks are saved in your browser, so they carry over between skills and visits.'
      : '',
    outfitAddsBonus
      ? 'Ticking a piece of the outfit adds its percentage to the XP bonus applied to the methods in the table.'
      : '',
  ].filter(Boolean);
  const priceSentences = [
    hasMaterials && hasOutput
      ? 'Where the data lists the materials a method uses and the item it produces, the table uses Grand Exchange prices, once they load, to show material cost, output value and profit per action.'
      : hasMaterials
        ? 'Where the data lists the materials a method uses, the table uses Grand Exchange prices, once they load, to show material cost per action. GP/XP is the cost of the materials per XP, shown as a negative figure, and Total is that cost over the XP still needed.'
        : hasOutput
          ? 'Where the data names the item a method produces, the table uses Grand Exchange prices, once they load, to show output value per action. GP/XP is that value per XP, and Total is that value over the XP still needed.'
          : '',
    noteCount > 0 ? 'The Notes column shows the short note the data holds for a method.' : '',
  ].filter(Boolean);
  const howItWorks = [
    `Enter your current level or XP and a goal. The calculator subtracts your current XP from the XP for the goal level to get the XP still needed, then divides that by the XP of each method, rounding up, to show how many actions each takes. Goals can go up to level ${MAX_VIRTUAL_LEVEL}, capped at ${formatNumber(MAX_XP)} XP.`,
    `The Category filter above the table narrows the list to one category. The lists on this page group the same methods by category and by the level that unlocks them, in bands of ${BAND_SIZE} levels.`,
    panelSentences.join(' '),
    priceSentences.join(' '),
  ].filter(Boolean);

  return { slug, name, intro, sections, faqs, howItWorks };
}
