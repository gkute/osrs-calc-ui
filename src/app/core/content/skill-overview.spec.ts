import { calculatorSlugs } from '../data/skills';
import { loadSkillSnapshot } from '../data/skill-snapshot.loader';
import { SkillAction, SkillSnapshot } from '../models/osrs.models';
import { xpOf } from '../xp/action-xp';
import { getXpForLevel } from '../xp/xp-table';
import { SkillOverview, buildSkillOverview, mentionCounts, minutesOf } from './skill-overview';

const words = (text: string) => text.split(/\s+/).filter(Boolean).length;
const textOf = (o: SkillOverview) =>
  [
    ...o.intro,
    ...o.sections.flatMap((s) => [
      s.heading,
      ...s.paragraphs,
      ...s.items.map((i) => `${i.label ?? ''} ${i.text}`),
    ]),
    ...o.faqs.flatMap((f) => [f.question, f.answer]),
  ].join(' ');

const action = (over: Partial<SkillAction> & { name: string }): SkillAction => ({
  category: 'Main',
  levelRequired: 1,
  experience: 10,
  members: false,
  ...over,
});
const snapshotOf = (actions: SkillAction[], quests: string[] = []): SkillSnapshot => ({
  skill: 'test',
  actions,
  quests,
  outfit: null,
});
/** The text shown as paragraphs: the intro, the paragraphs of each section and the FAQ answers. */
const paragraphsOf = (o: SkillOverview) => [
  ...o.intro,
  ...o.sections.flatMap((s) => s.paragraphs),
  ...o.faqs.map((f) => f.answer),
];
const sectionText = (o: SkillOverview, id: string) => {
  const section = o.sections.find((s) => s.id === id);
  return section ? [...section.paragraphs, ...section.items.map((i) => i.text)].join(' ') : '';
};

describe('buildSkillOverview fixtures', () => {
  it('counts the paragraphs that mention a whole method name, longest name first, ignoring quotes', () => {
    const counts = mentionCounts(
      [
        'Oak logs and Logs.',
        'Only Oak logs here.',
        'A note, “Logs + sacred oil”, is data.',
        "Logs' owner and Logsmith are not mentions.",
      ],
      ['Logs', 'Oak logs', 'Logsmith'],
    );
    expect(Object.fromEntries(counts)).toEqual({ 'Oak logs': 2, Logs: 1, Logsmith: 1 });
  });

  it('counts a method named once in the data-notes paragraph as one mention, so a later FAQ can name it', () => {
    const ing = [{ name: 'Thing', quantity: 1 }];
    const overview = buildSkillOverview(
      'test',
      snapshotOf([
        action({ name: 'P1', levelRequired: 1, members: true }),
        action({ name: 'P2', levelRequired: 2, members: true, experience: 99 }),
        action({ name: 'P3', levelRequired: 30, members: true }),
        // The lowest XP figure, so the range paragraph names F1 before the FAQ is chosen.
        action({ name: 'F1', levelRequired: 10, experience: 5, ingredients: ing }),
        action({ name: 'F2', levelRequired: 20, ingredients: ing }),
      ]),
    );
    const dataNotes = sectionText(overview, 'data-notes');
    expect(dataNotes).toContain(
      'The XP figures in the Test data run from 5 XP, for F1, up to 99 XP.',
    );
    // F1 is named there once, and the FAQ names it a second time; only F2 has room for the clause.
    expect(dataNotes).toContain('For 2 methods, among them F2, the data lists the materials');
    const faq = overview.faqs.find(
      (f) => f.question === 'Which Test methods are not members-only?',
    );
    expect(faq?.answer).toBe('The data marks 2 methods as not members-only: F1 and F2.');
    const counts = mentionCounts(paragraphsOf(overview), ['P1', 'P2', 'P3', 'F1', 'F2']);
    expect(counts.get('F1')).toBe(2);
    expect(counts.get('F2')).toBe(2);
  });

  it('gives a FAQ its names before the optional "among them" clause of the data-notes paragraph', () => {
    const ing = [{ name: 'Thing', quantity: 1 }];
    const overview = buildSkillOverview(
      'test',
      snapshotOf([
        action({ name: 'P1', levelRequired: 1, members: true, ingredients: ing }),
        action({ name: 'P2', levelRequired: 2, members: true, experience: 99, ingredients: ing }),
        action({ name: 'F1', levelRequired: 10, ingredients: ing }),
        action({ name: 'F2', levelRequired: 20, ingredients: ing }),
        action({ name: 'F3', levelRequired: 30, ingredients: ing }),
        action({ name: 'F4', levelRequired: 40, ingredients: ing }),
        action({ name: 'F5', levelRequired: 50, ingredients: ing }),
      ]),
    );
    // The five free methods fit the FAQ whole, so it lists all of them rather than three examples.
    expect(
      overview.faqs.find((f) => f.question === 'Which Test methods are not members-only?')?.answer,
    ).toBe('The data marks 5 methods as not members-only: F1, F2, F3, F4 and F5.');
    const counts = mentionCounts(paragraphsOf(overview), [
      'P1',
      'P2',
      'F1',
      'F2',
      'F3',
      'F4',
      'F5',
    ]);
    for (const [name, times] of counts) expect(times, name).toBeLessThanOrEqual(2);
  });

  it('says a category gives no XP instead of quoting a top XP of 0', () => {
    const overview = buildSkillOverview(
      'herblore',
      snapshotOf([
        action({
          name: 'Guam potion (unf)',
          category: 'Unfinished Potion',
          levelRequired: 3,
          experience: 0,
        }),
        action({
          name: 'Ranarr potion (unf)',
          category: 'Unfinished Potion',
          levelRequired: 30,
          experience: 0,
        }),
        action({ name: 'Attack potion', category: 'Potion', levelRequired: 3, experience: 25 }),
        action({ name: 'Strength potion', category: 'Potion', levelRequired: 12, experience: 50 }),
      ]),
    );
    const categories = overview.sections.find((s) => s.id === 'categories')!;
    const unf = categories.items.find((i) => i.label === 'Unfinished Potion')!;
    expect(unf.text).toBe(
      '2 methods at levels 3 to 30. The methods in this category give no XP in the data.',
    );
    expect(unf.text).not.toContain('highest');
    expect(categories.items.find((i) => i.label === 'Potion')!.text).toContain(
      'Strength potion at 50 XP',
    );
    const bands = overview.sections.find((s) => s.id === 'level-bands')!;
    expect(bands.items.map((i) => i.text).join(' ')).not.toMatch(/at 0 XP/);
  });

  it('says a level band and a single method give no XP when their top XP is 0', () => {
    const overview = buildSkillOverview(
      'test',
      snapshotOf([
        action({ name: 'Zero one', category: 'A', levelRequired: 1, experience: 0 }),
        action({ name: 'Zero two', category: 'B', levelRequired: 5, experience: 0 }),
        action({ name: 'Paid', category: 'C', levelRequired: 45, experience: 30 }),
      ]),
    );
    const bands = overview.sections.find((s) => s.id === 'level-bands')!;
    expect(bands.items[0].text).toContain('none of them gives any XP in the data');
    expect(bands.items[1].text).toBe(
      'Paid at level 45 is the only method that unlocks here, giving 30 XP.',
    );
    const single = overview.sections
      .find((s) => s.id === 'categories')!
      .items.find((i) => i.label === 'A')!;
    expect(single.text).toBe(
      'a single method, Zero one, needing level 1, which gives no XP in the data.',
    );
  });

  it('does not name a method when no method in the skill gives XP', () => {
    const overview = buildSkillOverview(
      'test',
      snapshotOf([
        action({ name: 'A', experience: 0 }),
        action({ name: 'B', levelRequired: 9, experience: 0 }),
      ]),
    );
    expect(overview.intro[1]).toContain('No Test method in our data gives any XP.');
    expect(overview.intro[1]).not.toContain('at 0 XP');
  });

  it('leaves out the median sentence when the median is not above the lowest level', () => {
    const flat = buildSkillOverview(
      'test',
      snapshotOf([
        action({ name: 'A', levelRequired: 3 }),
        action({ name: 'B', levelRequired: 3 }),
        action({ name: 'C', levelRequired: 40 }),
        action({ name: 'D', levelRequired: 40 }),
      ]),
    );
    expect(sectionText(flat, 'milestones')).not.toContain('Half');
    expect(sectionText(flat, 'milestones')).not.toContain('At least half');
    expect(sectionText(flat, 'milestones')).toBe(
      'Reaching level 40, the highest requirement in the data, takes 37,224 XP in total, under 1% of the 13,034,431 XP that level 99 needs.',
    );

    const spread = buildSkillOverview(
      'test',
      snapshotOf([
        action({ name: 'A', levelRequired: 3 }),
        action({ name: 'B', levelRequired: 20 }),
        action({ name: 'C', levelRequired: 30 }),
        action({ name: 'D', levelRequired: 40 }),
      ]),
    );
    expect(sectionText(spread, 'milestones')).toBe(
      'Reaching level 40, the highest requirement in the data, takes 37,224 XP in total, under 1% of the 13,034,431 XP that level 99 needs. At least half of the methods unlock by level 20, which takes 4,470 XP.',
    );
    expect(sectionText(spread, 'milestones')).not.toMatch(/\b[A-D]\b/);
  });

  it('uses the singular for a single quest-gated method', () => {
    const overview = buildSkillOverview(
      'test',
      snapshotOf(
        [
          action({ name: 'A', levelRequired: 1 }),
          action({ name: 'B', levelRequired: 30, questRequirement: 'Some Quest' }),
        ],
        ['Some Quest'],
      ),
    );
    const quests = overview.sections.find((s) => s.id === 'quests')!;
    expect(quests.items).toEqual([{ label: 'Some Quest', text: 'unlocks 1 method, namely B.' }]);
    expect(overview.intro[1]).toContain('1 method is tied to a quest in the data.');
    expect(overview.faqs[0].answer).toBe(
      'Yes, one method does. Its level requirement is 30, and it needs Some Quest.',
    );
  });

  it('never ends a list with "and 1 more" in the intro', () => {
    const overview = buildSkillOverview(
      'test',
      snapshotOf([
        action({ name: 'A', levelRequired: 50 }),
        action({ name: 'B', levelRequired: 50 }),
        action({ name: 'C', levelRequired: 50 }),
        action({ name: 'D', levelRequired: 1 }),
      ]),
    );
    expect(overview.intro[0]).toContain('A, B and C');
    expect(overview.intro.join(' ')).not.toContain('and 1 more');
  });

  it('says total XP without "planting plus harvest" where a farming method has no planting XP', () => {
    const overview = buildSkillOverview(
      'farming',
      snapshotOf([
        action({
          name: 'Potato',
          category: 'Allotment',
          plantXp: 8,
          harvestXp: 9,
          totalXp: 17,
          experience: undefined,
        }),
        action({
          name: 'Compost',
          category: 'Compost',
          plantXp: 0,
          harvestXp: 18,
          totalXp: 18,
          experience: undefined,
        }),
      ]),
    );
    const items = overview.sections.find((s) => s.id === 'categories')!.items;
    expect(items.find((i) => i.label === 'Compost')!.text).toContain('a single method');
    expect(items.map((i) => i.text).join(' ')).not.toContain('planting plus harvest');
    const multi = buildSkillOverview(
      'farming',
      snapshotOf([
        action({
          name: 'Compost',
          category: 'Compost',
          plantXp: 0,
          harvestXp: 18,
          totalXp: 18,
          experience: undefined,
        }),
        action({
          name: 'Supercompost',
          category: 'Compost',
          plantXp: 0,
          harvestXp: 26,
          totalXp: 26,
          experience: undefined,
        }),
      ]),
    );
    const text = multi.sections.find((s) => s.id === 'categories')!.items[0].text;
    expect(text).toContain('The highest total XP here is Supercompost at 26 XP.');
  });

  it('treats levels as "listed in the data" for a skill flagged in skill-content, whatever the numbers', () => {
    const uncertain = buildSkillOverview(
      'prayer',
      snapshotOf([
        ...[1, 2, 3].map((i) => action({ name: `Bone ${i}`, category: 'Bones', levelRequired: 1 })),
        action({ name: 'Head 1', category: 'Head', levelRequired: 3 }),
        action({ name: 'Head 2', category: 'Head', levelRequired: 93 }),
      ]),
    );
    const text = [
      ...uncertain.intro,
      ...uncertain.sections.flatMap((s) => [...s.paragraphs, ...s.items.map((i) => i.text)]),
      ...uncertain.faqs.flatMap((f) => [f.question, f.answer]),
    ].join(' ');
    expect(text).toContain('The highest level listed in the data is 93');
    expect(uncertain.sections.some((s) => s.id === 'milestones')).toBe(false);
    expect(uncertain.faqs.some((f) => /highest level requirement/.test(f.question))).toBe(false);
    expect(text).not.toMatch(/\bunlock/);
    expect(text).toContain(
      'No method in the data is listed at levels 21 to 40, 41 to 60 and 61 to 80.',
    );
    expect(text).not.toMatch(/more than half/i);
    expect(text).not.toMatch(/Getting there takes|Reaching level/);

    const normal = buildSkillOverview(
      'test',
      snapshotOf([
        action({ name: 'A', levelRequired: 1 }),
        action({ name: 'B', levelRequired: 30 }),
        action({ name: 'C', levelRequired: 60 }),
      ]),
    );
    expect(normal.sections.some((s) => s.id === 'milestones')).toBe(true);
    // Most methods at the lowest level is not what flags a skill: only the list in skill-content does.
    const heavy = buildSkillOverview(
      'mining',
      snapshotOf(
        [1, 2, 3]
          .map((i) => action({ name: `Rock ${i}`, levelRequired: 1 }))
          .concat(action({ name: 'Gem', levelRequired: 60 })),
      ),
    );
    expect(heavy.sections.some((s) => s.id === 'milestones')).toBe(true);
    expect(textOf(heavy)).not.toContain('listed in the data');
  });

  it('describes the XP range from the lowest paying method, and notes methods with no XP', () => {
    const overview = buildSkillOverview(
      'test',
      snapshotOf([
        action({ name: 'Free', experience: 0 }),
        action({ name: 'Small', levelRequired: 2, experience: 4.5 }),
        action({ name: 'Big', levelRequired: 9, experience: 90 }),
      ]),
    );
    const text = sectionText(overview, 'data-notes');
    expect(text).toContain('run from 4.5 XP, for Small, up to 90 XP.');
    expect(text).not.toContain('(Small)');
    expect(text).toContain('1 method in the data is listed without any XP and is left out');
  });

  it('does not say "highest" or "starting with" for a band holding one method, and says so for zero XP', () => {
    const overview = buildSkillOverview(
      'test',
      snapshotOf([
        action({ name: 'A', levelRequired: 1 }),
        action({ name: 'Free', levelRequired: 85, experience: 0 }),
      ]),
    );
    const bands = overview.sections.find((s) => s.id === 'level-bands')!;
    expect(bands.items.map((i) => i.text)).toEqual([
      'A at level 1 is the only method that unlocks here, giving 10 XP.',
      'Free at level 85 is the only method that unlocks here, and it gives no XP in the data.',
    ]);
  });

  it('lists a whole band in order, and cuts a long one with a count of the rest', () => {
    const many = Array.from({ length: 8 }, (_, i) =>
      action({ name: `M${i}`, levelRequired: i + 1, experience: i + 1 }),
    );
    const few = many.slice(0, 3);
    const long = buildSkillOverview('test', snapshotOf(many)).sections.find(
      (s) => s.id === 'level-bands',
    )!;
    expect(long.items[0].text).toContain(
      'Starting with the lowest requirement they are M0 at level 1, M1 at level 2, M2 at level 3, M3 at level 4, M4 at level 5 and 3 more.',
    );
    const short = buildSkillOverview('test', snapshotOf(few)).sections.find(
      (s) => s.id === 'level-bands',
    )!;
    expect(short.items[0].text).toContain(
      'In order of level they are M0 at level 1, M1 at level 2 and M2 at level 3.',
    );
  });

  it('compares the categories: the largest, and the widest span of levels', () => {
    // One wording, whatever the skill.
    const sentences = (snapshot: SkillSnapshot) =>
      new Set(
        calculatorSlugs
          .filter((slug) => slug !== 'prayer')
          .map(
            (slug) =>
              buildSkillOverview(slug, snapshot).sections.find((s) => s.id === 'categories')!
                .paragraphs[0],
          ),
      );
    const overview = buildSkillOverview(
      'test',
      snapshotOf([
        action({ name: 'A1', category: 'Big', levelRequired: 1 }),
        action({ name: 'A2', category: 'Big', levelRequired: 90 }),
        action({ name: 'A3', category: 'Big', levelRequired: 50 }),
        action({ name: 'B1', category: 'Small', levelRequired: 10 }),
        action({ name: 'B2', category: 'Small', levelRequired: 30 }),
        action({ name: 'C1', category: 'Single', levelRequired: 5 }),
      ]),
    );
    expect(
      sentences(
        snapshotOf([
          action({ name: 'A1', category: 'Big', levelRequired: 1 }),
          action({ name: 'A2', category: 'Big', levelRequired: 90 }),
          action({ name: 'A3', category: 'Big', levelRequired: 50 }),
          action({ name: 'B1', category: 'Small', levelRequired: 10 }),
          action({ name: 'B2', category: 'Small', levelRequired: 30 }),
          action({ name: 'C1', category: 'Single', levelRequired: 5 }),
        ]),
      ),
    ).toEqual(
      new Set([
        'Big is both the largest category, with 3 of the 6 methods, and the one that spans the widest range of levels (1 to 90).',
      ]),
    );
    expect(overview.sections.find((s) => s.id === 'categories')!.paragraphs[0]).not.toMatch(
      /levels, levels/,
    );
    const split = buildSkillOverview(
      'test',
      snapshotOf([
        action({ name: 'A1', category: 'Few', levelRequired: 1 }),
        action({ name: 'B1', category: 'Many', levelRequired: 10 }),
        action({ name: 'B2', category: 'Many', levelRequired: 12 }),
        action({ name: 'C1', category: 'Wide', levelRequired: 3 }),
        action({ name: 'C2', category: 'Wide', levelRequired: 80 }),
        action({ name: 'C3', category: 'Wide', levelRequired: 81 }),
        action({ name: 'C4', category: 'Wide', levelRequired: 82 }),
      ]),
    );
    expect(split.sections.find((s) => s.id === 'categories')!.paragraphs[0]).toBe(
      'Wide is both the largest category, with 4 of the 7 methods, and the one that spans the widest range of levels (3 to 82).',
    );
    const apart = buildSkillOverview(
      'test',
      snapshotOf([
        action({ name: 'M1', category: 'Many', levelRequired: 10 }),
        action({ name: 'M2', category: 'Many', levelRequired: 12 }),
        action({ name: 'M3', category: 'Many', levelRequired: 14 }),
        action({ name: 'W1', category: 'Wide', levelRequired: 3 }),
        action({ name: 'W2', category: 'Wide', levelRequired: 80 }),
      ]),
    );
    expect(apart.sections.find((s) => s.id === 'categories')!.paragraphs[0]).toBe(
      'Many is the largest category, with 3 of the 5 methods. The widest range of levels (3 to 80) belongs to Wide.',
    );
    const tied = buildSkillOverview(
      'test',
      snapshotOf([
        action({ name: 'A1', category: 'One', levelRequired: 1 }),
        action({ name: 'A2', category: 'One', levelRequired: 2 }),
        action({ name: 'B1', category: 'Two', levelRequired: 1 }),
        action({ name: 'B2', category: 'Two', levelRequired: 2 }),
      ]),
    );
    expect(tied.sections.find((s) => s.id === 'categories')!.paragraphs[0]).toBe(
      'One and Two are the largest categories, tied at 2 methods each.',
    );
    const one = buildSkillOverview(
      'test',
      snapshotOf([action({ name: 'A' }), action({ name: 'B' })]),
    );
    expect(one.sections.find((s) => s.id === 'categories')!.paragraphs).toEqual([]);
  });

  it('words the middle and the quartiles of the XP figures, and leaves the top figure to the intro', () => {
    const run = (xps: number[]) =>
      buildSkillOverview(
        'test',
        snapshotOf(
          xps.map((xp, i) => action({ name: `M${i + 1}`, levelRequired: i + 1, experience: xp })),
        ),
      );
    const even = run([10, 20, 30, 40, 50, 60, 70, 80]);
    const text = sectionText(even, 'data-notes');
    expect(text).toBe(
      'The lowest XP figure in the Test data is 10 XP, for M1. Measured as XP per action, M4 and M5 sit in the middle of the ranking, at 40 and 50 XP. A quarter give 20 XP or less and at least a quarter give 60 XP or more.',
    );
    expect(text).not.toContain('80 XP');
    expect(even.intro[1]).toContain('M8 at 80 XP');

    // An odd count with no ties at the middle: half the methods are above it and half below.
    expect(sectionText(run([10, 20, 30, 40, 50]), 'data-notes')).toBe(
      'The lowest XP figure in the Test data is 10 XP, for M1. Measured as XP per action, half the methods give more than 30 XP and half give less, with M3 in the middle. At least a quarter give 20 XP or less and at least a quarter give 40 XP or more.',
    );
    // A tie at the middle figure makes "half above, half below" untrue, so only the middle method is named.
    expect(sectionText(run([10, 20, 20, 40, 50]), 'data-notes')).toBe(
      'The lowest XP figure in the Test data is 10 XP, for M1. Measured as XP per action, M3 sits in the middle of the ranking at 20 XP. At least a quarter give 20 XP or less and at least a quarter give 40 XP or more.',
    );
  });

  it('adds a FAQ from the data to a page that would otherwise have none besides level 99', () => {
    const noXp = buildSkillOverview(
      'test',
      snapshotOf([
        action({ name: 'Plain', experience: 0 }),
        action({ name: 'Other', levelRequired: 5 }),
        action({ name: 'Third', levelRequired: 5 }),
      ]),
    );
    // Every method is free, so there is no "not members-only" question.
    expect(noXp.faqs.map((f) => f.question)).toEqual([
      'Which Test methods give no XP?',
      'How much XP is needed for level 99 in Test?',
    ]);
    expect(noXp.faqs[0].answer).toBe('The data lists 1 method without any XP: Plain.');

    const crowded = buildSkillOverview(
      'test',
      snapshotOf([
        action({ name: 'A', levelRequired: 7, members: undefined }),
        action({ name: 'B', levelRequired: 7, members: undefined }),
        action({ name: 'C', levelRequired: 9, members: undefined }),
        action({ name: 'D', levelRequired: 1, members: undefined }),
      ]),
    );
    expect(crowded.faqs[0]).toEqual({
      question: 'Which level unlocks the most Test methods?',
      answer: 'Level 7, with 2 of the 4 methods, namely A and B.',
    });
    const many = buildSkillOverview(
      'test',
      snapshotOf(
        ['A', 'B', 'C', 'D']
          .map((name) => action({ name, levelRequired: 7, members: undefined }))
          .concat(
            action({ name: 'E', levelRequired: 9, members: undefined }),
            action({ name: 'F', levelRequired: 1, members: undefined }),
          ),
      ),
    );
    expect(many.faqs[0].answer).toBe('Level 7, with 4 of the 6 methods, among them A, B and C.');
  });

  it('skips the most-methods FAQ when that level is the lowest level', () => {
    const lowest = buildSkillOverview(
      'test',
      snapshotOf([
        action({ name: 'A', levelRequired: 1, members: undefined }),
        action({ name: 'B', levelRequired: 1, members: undefined }),
        action({ name: 'C', levelRequired: 9, members: undefined }),
      ]),
    );
    expect(lowest.faqs.map((f) => f.question)).toEqual([
      'How much XP is needed for level 99 in Test?',
    ]);
  });

  it('asks which Farming crops take longest to grow, reading the display text', () => {
    const crop = (name: string, growthTime: string, growthTimeDisplay: string) =>
      action({
        name,
        category: 'Tree',
        experience: undefined,
        totalXp: 10,
        growthTime,
        growthTimeDisplay,
      } as Partial<SkillAction> & { name: string });
    const overview = buildSkillOverview(
      'farming',
      snapshotOf([
        crop('Oak', '03:20:00', '3h 20m'),
        crop('Rosewood', '4.10:40:00', '106h 40m'),
        crop('Redwood', '4.10:40:00', '106h 40m'),
        crop('Teak', '3.02:40:00', '74h 40m'),
      ]),
    );
    expect(overview.faqs).toEqual([
      {
        question: 'Which Farming crops take longest to grow in the data?',
        answer: 'Redwood and Rosewood take longest, at 106h 40m each.',
      },
      overview.faqs[1],
    ]);
    expect(overview.faqs[1].question).toBe('How much XP is needed for level 99 in Farming?');
    const single = buildSkillOverview(
      'farming',
      snapshotOf([crop('Oak', '03:20:00', '3h 20m'), crop('Teak', '03:40:00', '3h 40m')]),
    );
    expect(single.faqs[0].answer).toBe('Teak takes longest, at 3h 40m.');
  });

  it('reads minutes from a growth-time display text', () => {
    expect(minutesOf('106h 40m')).toBe(6400);
    expect(minutesOf('40m')).toBe(40);
    expect(minutesOf('2h')).toBe(120);
    expect(minutesOf('1h 00m')).toBe(60);
    expect(minutesOf('')).toBeNull();
    expect(minutesOf(undefined)).toBeNull();
    expect(minutesOf('3.02:40:00')).toBeNull();
  });

  it('words the quest FAQ from the levels and quests, not from the other sections', () => {
    const quest = (name: string, levelRequired: number, questRequirement?: string) =>
      action({ name, levelRequired, questRequirement });
    const several = buildSkillOverview(
      'test',
      snapshotOf([quest('A', 1), quest('B', 30, 'Q1'), quest('C', 60, 'Q2'), quest('D', 60, 'Q3')]),
    );
    expect(several.faqs[0].answer).toBe(
      'Yes. Their level requirements run from 30 to 60, and those at 60 need Q2 and Q3.',
    );
    const same = buildSkillOverview(
      'test',
      snapshotOf([quest('A', 1), quest('B', 30, 'Q1'), quest('C', 30, 'Q1')]),
    );
    expect(same.faqs[0].answer).toBe(
      'Yes. Their level requirements are all 30, and the quest involved is Q1.',
    );
    const one = buildSkillOverview('test', snapshotOf([quest('A', 1), quest('B', 30, 'Q1')]));
    expect(one.faqs[0].answer).toBe(
      'Yes, one method does. Its level requirement is 30, and it needs Q1.',
    );
  });

  it('words the outfit FAQ from the per-piece bonuses', () => {
    const outfitOf = (bonuses: number[], fullSetBonusPercent: number): SkillSnapshot => ({
      ...snapshotOf([action({ name: 'A' })]),
      outfit: {
        outfitName: 'Test',
        fullSetBonusPercent,
        pieces: bonuses.map((bonusPercent, i) => ({ name: `Piece ${i}`, bonusPercent })),
      } as SkillSnapshot['outfit'],
    });
    expect(buildSkillOverview('test', outfitOf([0.4, 0.4], 0.5)).faqs[0].answer).toBe(
      "Yes. Tick the Test pieces you own and the table adds their bonus to each method's XP. Each piece adds 0.4% on its own, and the set bonus only counts once every piece is ticked.",
    );
    expect(buildSkillOverview('test', outfitOf([0.2, 0.8], 0)).faqs[0].answer).toBe(
      "Yes. Tick the Test pieces you own and the table adds their bonus to each method's XP. A single piece adds between 0.2% and 0.8%.",
    );
  });

  it('starts only from methods that give XP and need no quest', () => {
    const snapshot = snapshotOf([
      action({ name: 'Paying', levelRequired: 1 }),
      action({ name: 'Bonus', levelRequired: 1, experience: 0 }),
      action({ name: 'Gated', levelRequired: 1, questRequirement: 'Q' }),
      action({ name: 'Late', levelRequired: 50, experience: 99 }),
    ]);
    // Prayer words its levels differently and has no start sentence.
    for (const slug of calculatorSlugs.filter((s) => s !== 'prayer')) {
      const intro = buildSkillOverview(slug, snapshot).intro[1];
      expect(intro, slug).toContain('At the other end, Paying is available from level 1.');
      expect(intro, slug).not.toMatch(/Bonus|Gated/);
    }
  });

  it('writes the members split one way, whatever the skill', () => {
    const snapshot = snapshotOf([
      action({ name: 'A', members: true }),
      action({ name: 'B', members: true }),
      action({ name: 'C', members: false }),
    ]);
    const sentences = new Set(
      calculatorSlugs.map((slug) =>
        buildSkillOverview(slug, snapshot)
          .intro[0].split(/(?<=\.) /)
          .at(-1),
      ),
    );
    expect(sentences).toEqual(
      new Set(['2 of the 3 methods are marked members-only and 1 is not.']),
    );
  });

  it('words the intro one way, whatever the skill', () => {
    const snapshot = snapshotOf(
      [
        action({ name: 'A', category: 'One' }),
        action({ name: 'B', category: 'Two', levelRequired: 30, members: true }),
        action({ name: 'C', category: 'Two', levelRequired: 60, experience: 50 }),
        action({ name: 'D', category: 'Two', levelRequired: 60, questRequirement: 'Q' }),
      ],
      ['Q'],
    );
    const intros = new Set(
      calculatorSlugs
        .filter((slug) => slug !== 'prayer')
        .map((slug) => {
          const overview = buildSkillOverview(slug, snapshot);
          // Farming measures XP as total XP, the one place where the wording differs by skill.
          return overview.intro
            .join(' | ')
            .replaceAll(overview.name, 'NAME')
            .replace('The highest total XP', 'The highest XP per action');
        }),
    );
    expect(intros).toEqual(
      new Set([
        'Our NAME data covers 4 training methods across 2 categories: One and Two. The lowest level requirement is 1 and the highest is 60, for C and D. 1 of the 4 methods is marked members-only and 3 are not. | The highest XP per action in our data is C at 50 XP. At the other end, A is available from level 1. 1 method is tied to a quest in the data.',
      ]),
    );
  });

  it('words materials, outputs and notes correctly when they cover every method', () => {
    const ing = [{ name: 'Thing', quantity: 1 }];
    const overview = buildSkillOverview(
      'test',
      snapshotOf([
        action({ name: 'A', ingredients: ing, outputItemId: 1, notes: 'n1' }),
        action({ name: 'B', levelRequired: 5, ingredients: ing, outputItemId: 2, notes: 'n2' }),
      ]),
    );
    const text = sectionText(overview, 'data-notes');
    expect(text).toContain('and all of them also name the item that is produced');
    expect(text).toContain('Every one of the 2 methods carries a short note');
    const single = buildSkillOverview(
      'test',
      snapshotOf([
        action({ name: 'A', ingredients: ing, outputItemId: 1 }),
        action({ name: 'B', levelRequired: 5 }),
      ]),
    );
    expect(sectionText(single, 'data-notes')).toContain('and it also names the item');
  });

  it('does not call level 99 "about 100%" of level 99', () => {
    const overview = buildSkillOverview(
      'test',
      snapshotOf([action({ name: 'A' }), action({ name: 'B', levelRequired: 99 })]),
    );
    // The XP for level 99 is stated by the level-99 FAQ, so nothing is left to say here.
    expect(overview.sections.some((s) => s.id === 'milestones')).toBe(false);
    expect(overview.faqs.at(-1)!.answer).toContain('13,034,431');

    const withMedian = buildSkillOverview(
      'test',
      snapshotOf([
        action({ name: 'A' }),
        action({ name: 'B', levelRequired: 50 }),
        action({ name: 'C', levelRequired: 99 }),
        action({ name: 'D', levelRequired: 99 }),
      ]),
    );
    expect(sectionText(withMedian, 'milestones')).toBe(
      'At least half of the methods unlock by level 50, which takes 101,333 XP.',
    );
  });

  it('words the milestones and the level 99 answer one way, whatever the skill', () => {
    const snapshot = snapshotOf([
      action({ name: 'A' }),
      action({ name: 'B', levelRequired: 20 }),
      action({ name: 'C', levelRequired: 40 }),
    ]);
    const overviews = calculatorSlugs
      .filter((slug) => slug !== 'prayer')
      .map((slug) => buildSkillOverview(slug, snapshot));
    expect(new Set(overviews.map((o) => sectionText(o, 'milestones')))).toEqual(
      new Set([
        'Reaching level 40, the highest requirement in the data, takes 37,224 XP in total, under 1% of the 13,034,431 XP that level 99 needs. At least half of the methods unlock by level 20, which takes 4,470 XP.',
      ]),
    );
    const last = overviews.map((o) => o.faqs.at(-1)!);
    expect(new Set(last.map((f) => f.answer))).toEqual(
      new Set([
        '13,034,431 XP in total. Level 98 takes 11,805,606 XP, so the last level alone adds 1,228,825 XP.',
      ]),
    );
    // The answer is the same on every page, so it is flagged as shared content; no other FAQ is.
    expect(last.every((f) => f.boilerplate === true)).toBe(true);
    expect(overviews.flatMap((o) => o.faqs.slice(0, -1)).some((f) => f.boilerplate)).toBe(false);
  });

  it('says nothing about a members split when the data has no members flag', () => {
    const overview = buildSkillOverview(
      'test',
      snapshotOf([
        action({ name: 'A', members: undefined }),
        action({ name: 'B', levelRequired: 4, members: undefined }),
      ]),
    );
    expect(overview.intro[0]).not.toMatch(/members|free-to-play/i);
  });

  it('quotes at most one of two near-duplicate notes, and keeps a note that shares few words', () => {
    const three = buildSkillOverview(
      'test',
      snapshotOf([
        action({ name: 'A', notes: '50% chance with no ring of forging' }),
        action({ name: 'B', levelRequired: 2, notes: '50% success without ring of forging' }),
        action({ name: 'C', levelRequired: 3, notes: '1 bar' }),
      ]),
    );
    expect(sectionText(three, 'data-notes')).toContain(
      'for example “50% chance with no ring of forging” and “1 bar”',
    );
    expect(sectionText(three, 'data-notes')).not.toContain('without ring of forging');

    // "50% extra with a pickaxe" shares 2 of its 5 words with the first note (under 60%), so it stays.
    const four = buildSkillOverview(
      'test',
      snapshotOf([
        action({ name: 'A', notes: '50% chance with no ring of forging' }),
        action({ name: 'B', levelRequired: 2, notes: '50% success without ring of forging' }),
        action({ name: 'C', levelRequired: 3, notes: '1 bar' }),
        action({ name: 'D', levelRequired: 4, notes: '50% extra with a pickaxe' }),
      ]),
    );
    expect(sectionText(four, 'data-notes')).toContain(
      'for example “50% chance with no ring of forging”, “1 bar” and “50% extra with a pickaxe”',
    );
    expect(sectionText(four, 'data-notes')).not.toContain('without ring of forging');
  });

  it('does not repeat the top method as a place to start when it unlocks at the lowest level', () => {
    const shared = buildSkillOverview(
      'test',
      snapshotOf([
        action({ name: 'A', experience: 90 }),
        action({ name: 'B', experience: 10 }),
        action({ name: 'C', levelRequired: 50, experience: 20 }),
      ]),
    );
    expect(shared.intro[1]).toBe(
      'The highest XP per action in our data is A at 90 XP, which unlocks at level 1. B is also available from level 1.',
    );
    const alone = buildSkillOverview(
      'test',
      snapshotOf([
        action({ name: 'A', experience: 90 }),
        action({ name: 'C', levelRequired: 50, experience: 20 }),
      ]),
    );
    expect(alone.intro[1]).toBe(
      'The highest XP per action in our data is A at 90 XP, which unlocks at level 1.',
    );
  });

  it('words each branch of the intro: members, requirement, start and quest sentences', () => {
    const intro = (actions: SkillAction[], slug = 'test') =>
      buildSkillOverview(slug, snapshotOf(actions)).intro.join(' ');
    expect(
      intro([action({ name: 'A', members: true }), action({ name: 'B', members: true })]),
    ).toContain('Every method is marked members-only.');
    expect(intro([action({ name: 'A' }), action({ name: 'B' })])).toContain(
      'None of the methods is marked members-only.',
    );
    expect(
      intro([action({ name: 'A' }), action({ name: 'B', levelRequired: 50, experience: 99 })]),
    ).toContain(
      'The highest XP per action in our data is B at 99 XP, and it is also the method with the highest level requirement.',
    );
    expect(
      intro([action({ name: 'A', levelRequired: 7 }), action({ name: 'B', levelRequired: 7 })]),
    ).toContain('Every one of them asks for level 7.');
    expect(
      intro([
        action({ name: 'A' }),
        action({ name: 'B' }),
        action({ name: 'C', levelRequired: 50, experience: 99 }),
      ]),
    ).toContain('At the other end, A and B are available from level 1.');
    expect(
      intro([
        action({ name: 'A', questRequirement: 'Q' }),
        action({ name: 'B', levelRequired: 3, questRequirement: 'Q' }),
        action({ name: 'C', levelRequired: 50 }),
      ]),
    ).toContain('2 methods are tied to a quest in the data.');
    const prayer = intro(
      [
        action({ name: 'A' }),
        action({ name: 'B' }),
        action({ name: 'C', levelRequired: 50, experience: 99 }),
      ],
      'prayer',
    );
    expect(prayer).toContain('2 of the 3 methods are listed at level 1.');
    expect(prayer).toContain('The highest level listed in the data is 50, for C.');
  });
});

describe('buildSkillOverview', () => {
  const overviews = new Map<string, { snapshot: SkillSnapshot; overview: SkillOverview }>();

  beforeAll(async () => {
    for (const slug of calculatorSlugs) {
      const snapshot = (await loadSkillSnapshot(slug))!;
      overviews.set(slug, { snapshot, overview: buildSkillOverview(slug, snapshot) });
    }
  });

  it('mentions the snapshot method count in the first intro paragraph of every skill', () => {
    for (const [slug, { snapshot, overview }] of overviews) {
      expect(overview.intro[0], slug).toContain(`${snapshot.actions.length} `);
      expect(overview.intro[0], slug).toContain(overview.name);
    }
  });

  it('gives every skill a distinct intro', () => {
    const intros = new Set([...overviews.values()].map((o) => o.overview.intro.join(' ')));
    expect(intros.size).toBe(calculatorSlugs.length);
    const firsts = new Set([...overviews.values()].map((o) => o.overview.intro[0]));
    expect(firsts.size).toBe(calculatorSlugs.length);
  });

  it('writes at least 250 words of generated text per skill', () => {
    const counts = [...overviews].map(([slug, { overview }]) => [slug, words(textOf(overview))]);
    console.info(`word counts: ${counts.map(([s, c]) => `${s}=${c}`).join(' ')}`);
    for (const [slug, count] of counts)
      expect(count as number, String(slug)).toBeGreaterThanOrEqual(250);
  });

  it('lists every category once, with its method count', () => {
    const { snapshot, overview } = overviews.get('mining')!;
    const section = overview.sections.find((s) => s.id === 'categories')!;
    const categories = new Set(snapshot.actions.map((a) => a.category));
    expect(section.items.map((i) => i.label).sort()).toEqual([...categories].sort());
    const ore = section.items.find((i) => i.label === 'Ore')!;
    const oreCount = snapshot.actions.filter((a) => a.category === 'Ore').length;
    expect(ore.text).toContain(`${oreCount} methods`);
  });

  it('places every method in exactly one level band', () => {
    for (const [slug, { snapshot, overview }] of overviews) {
      const bands = overview.sections.find((s) => s.id === 'level-bands')!;
      const total = bands.items.reduce(
        (sum, i) =>
          sum + (/^[\d,]+ methods/.test(i.text) ? parseInt(i.text.replace(/,/g, ''), 10) : 1),
        0,
      );
      expect(total, slug).toBe(snapshot.actions.length);
    }
  });

  it('uses the XP table for the milestone figures', () => {
    const { snapshot, overview } = overviews.get('mining')!;
    const max = Math.max(...snapshot.actions.map((a) => a.levelRequired));
    const milestone = overview.sections.find((s) => s.id === 'milestones')!.paragraphs[0];
    expect(milestone).toContain(getXpForLevel(max).toLocaleString('en-US'));
    expect(milestone).toContain('13,034,431');
  });

  it('describes a quest section only when methods or quests exist', () => {
    expect(overviews.get('mining')!.overview.sections.some((s) => s.id === 'quests')).toBe(true);
    expect(overviews.get('cooking')!.overview.sections.some((s) => s.id === 'quests')).toBe(false);
  });

  it('describes the outfit pieces and set bonus, and the gauntlets separately', () => {
    const mining = overviews.get('mining')!.overview.sections.find((s) => s.id === 'outfit')!;
    expect(mining.items.length).toBe(4);
    expect(mining.paragraphs[0]).toContain('set bonus of 0.5%');
    expect(mining.paragraphs[0]).toContain('2.5% in total');
    const smithing = overviews.get('smithing')!.overview.sections.find((s) => s.id === 'outfit')!;
    expect(smithing.paragraphs[0]).toContain('Gold bars: 22.5');
    expect(smithing.items.length).toBe(0);
  });

  it('does not mention a members split when the data carries no members flag', () => {
    for (const slug of ['farming', 'herblore', 'sailing']) {
      const { intro } = overviews.get(slug)!.overview;
      expect(intro[0], slug).not.toMatch(/members|free-to-play/i);
    }
  });

  it('never states a zero-XP maximum, "and 1 more", or a level that takes 0 XP', () => {
    for (const [slug, { overview }] of overviews) {
      const text = textOf(overview);
      expect(text, slug).not.toMatch(/at 0 XP/);
      expect(text, slug).not.toContain('and 1 more');
      expect(text, slug).not.toMatch(/which takes 0 XP/);
    }
  });

  it('calls prayer levels "listed in the data" and drops its milestones and highest-level FAQ', () => {
    const { overview } = overviews.get('prayer')!;
    const text = textOf(overview);
    expect(overview.intro[0]).toContain('The highest level listed in the data is 93');
    expect(overview.sections.some((s) => s.id === 'milestones')).toBe(false);
    expect(overview.faqs.some((f) => /highest level requirement/.test(f.question))).toBe(false);
    expect(text).not.toMatch(/7,195,629/);
    expect(text).not.toMatch(/Prayer level/i);
  });

  it('uses combined planting and harvest XP for farming', () => {
    const { snapshot, overview } = overviews.get('farming')!;
    expect(xpOf(snapshot.actions[0])).toBe(snapshot.actions[0].totalXp);
    expect(overview.intro[1]).toContain('total XP');
  });

  it('does not say farming methods name an item the table prices, as the table shows no prices for them', () => {
    const { snapshot, overview } = overviews.get('farming')!;
    expect(snapshot.actions.every((a) => a.itemId != null)).toBe(true);
    expect(textOf(overview)).not.toContain('Grand Exchange');
    expect(textOf(overview)).not.toContain('looks up a price');
    // Where items are products (mining), the statement is still made.
    expect(textOf(overviews.get('mining')!.overview)).toContain(
      'name an item the table looks up a price for',
    );
  });

  it('counts only the rows with an output item under the shared rule in the Grand Exchange sentence', () => {
    // Hunter: the Birdhouse rows' item ids are the bird houses themselves, so they are left out.
    const hunter = overviews.get('hunter')!;
    const birdhouses = hunter.snapshot.actions.filter((a) => a.category === 'Birdhouse');
    const others = hunter.snapshot.actions.filter(
      (a) => a.itemId != null && a.category !== 'Birdhouse',
    );
    expect(birdhouses.length).toBeGreaterThan(0);
    expect(birdhouses.every((a) => a.itemId != null)).toBe(true);
    const counted =
      /(\d+) of the \d+ methods in the data name an item the table looks up a price for/.exec(
        textOf(hunter.overview),
      );
    expect(Number(counted?.[1])).toBe(others.length);
  });

  it('leaves the Grand Exchange sentence out where no row has an output item (magic, prayer, firemaking)', () => {
    const magic = overviews.get('magic')!;
    // Magic's only item ids are the "Enchant Bolt" rows, which are not a product.
    expect(magic.snapshot.actions.filter((a) => a.itemId != null).map((a) => a.category)).toEqual(
      magic.snapshot.actions.filter((a) => a.itemId != null).map(() => 'Enchant Bolt'),
    );
    for (const slug of ['magic', 'prayer', 'firemaking']) {
      expect(textOf(overviews.get(slug)!.overview), slug).not.toContain('looks up a price for');
    }
  });

  it('adds the prayer multipliers and farming patch sections from their snapshots', () => {
    const prayer = overviews.get('prayer')!;
    expect(prayer.overview.sections.find((s) => s.id === 'prayer-bonuses')!.items.length).toBe(
      prayer.snapshot.prayerBonuses!.length,
    );
    expect(overviews.get('farming')!.overview.sections.some((s) => s.id === 'patches')).toBe(true);
    expect(overviews.get('mining')!.overview.sections.some((s) => s.id === 'patches')).toBe(false);
  });

  it('keeps the FAQs that name methods on the real pages, with a list that fits given whole', () => {
    const answerOf = (slug: string, start: string) =>
      overviews.get(slug)!.overview.faqs.find((f) => f.question.startsWith(start))?.answer;
    // Firemaking's lowest XP figure is shared by Logs and Achey tree logs, which the data-notes paragraph
    // now names; with Logs also named in the intro, it has no room for the whole list.
    expect(answerOf('firemaking', 'Which Firemaking methods are not members-only?')).toBe(
      'The data marks 5 methods as not members-only, for example Oak logs, Willow logs and Maple logs.',
    );
    expect(answerOf('woodcutting', 'Which Woodcutting methods are not members-only?')).toBe(
      'The data marks 5 methods as not members-only: Logs, Oak logs, Willow logs, Maple logs and Yew logs.',
    );
    expect(answerOf('prayer', 'Which Prayer methods are not members-only?')).toBe(
      'The data marks 5 methods as not members-only: Bat bones, Big bones, Bones, Burnt bones and Monkey bones.',
    );
  });

  it('attaches the top level of a mixed-level intro to its method, not to the whole range', () => {
    const intro = overviews.get('construction')!.overview.intro[0];
    expect(intro).toContain(
      'The lowest level requirement is 1 and the highest is 85, for Gilded clock.',
    );
  });

  it('answers the quest question in words that stand alone for a single method', () => {
    for (const slug of ['construction', 'smithing']) {
      const answer = overviews.get(slug)!.overview.faqs[0].answer;
      expect(answer, slug).toMatch(
        /^Yes, one method does\. Its level requirement is \d+, and it needs /,
      );
    }
  });

  it('gives each skill 2 to 4 FAQs ending with the XP for level 99', () => {
    for (const [slug, { overview }] of overviews) {
      expect(overview.faqs.length, slug).toBeGreaterThanOrEqual(2);
      expect(overview.faqs.length, slug).toBeLessThanOrEqual(4);
      expect(overview.faqs.at(-1)!.answer, slug).toContain('13,034,431');
    }
  });

  it('has no FAQ that restates the intro or the milestones', () => {
    for (const [slug, { overview }] of overviews) {
      for (const faq of overview.faqs) {
        expect(faq.question, slug).not.toMatch(/highest level requirement|How many .* methods/);
      }
      expect(new Set(overview.faqs.map((f) => f.question)).size, slug).toBe(overview.faqs.length);
    }
  });

  it('states no XP-table figure more than twice on a page', () => {
    const tableXp = new Set<string>();
    for (let level = 2; level <= 127; level++) {
      const xp = getXpForLevel(level);
      if (xp >= 1000) tableXp.add(xp.toLocaleString('en-US'));
    }
    for (const [slug, { overview }] of overviews) {
      const found = textOf(overview).match(/\d{1,3}(?:,\d{3})+/g) ?? [];
      const counts = new Map<string, number>();
      for (const figure of found)
        if (tableXp.has(figure)) counts.set(figure, (counts.get(figure) ?? 0) + 1);
      for (const [figure, times] of counts)
        expect(times, `${slug}: ${figure}`).toBeLessThanOrEqual(2);
    }
  });

  it('leaves the fixed how-it-works explanations to the shared section, stated once', () => {
    const fixed = [
      'Category filter',
      'saved in your browser',
      'Completed Quests panel',
      'XP table page',
      'Notes column',
      'Grand Exchange prices',
    ];
    for (const [slug, { overview }] of overviews) {
      for (const phrase of fixed)
        expect(textOf(overview), `${slug}: ${phrase}`).not.toContain(phrase);
      // Each explanation is there at most once, and "Category filter" on every page.
      const shared = overview.howItWorks.join(' ');
      for (const phrase of fixed.filter((f) => f !== 'XP table page'))
        expect(shared.split(phrase).length - 1, `${slug}: ${phrase}`).toBeLessThanOrEqual(1);
      expect(shared, slug).toContain('Category filter');
    }
  });

  it('says only what the page has in how it works: Notes column, quests, outfit', () => {
    for (const [slug, { snapshot, overview }] of overviews) {
      const shared = overview.howItWorks.join(' ');
      const hasNotes = snapshot.actions.some((a) => a.notes);
      const hasGated = snapshot.actions.some((a) => a.questRequirement);
      const hasPanel = hasGated || snapshot.quests.length > 0;
      const hasBonus = !!snapshot.outfit?.pieces.some((p) => p.bonusPercent > 0);
      expect(shared.includes('Notes column'), `${slug}: Notes column`).toBe(hasNotes);
      expect(shared.includes('Completed Quests panel'), `${slug}: quests`).toBe(hasGated);
      expect(shared.includes('saved in your browser'), `${slug}: saved`).toBe(hasPanel);
      expect(shared.includes('Ticking a piece of the outfit'), `${slug}: outfit`).toBe(hasBonus);
    }
    for (const slug of ['farming', 'herblore', 'prayer'])
      expect(overviews.get(slug)!.overview.howItWorks.join(' '), slug).not.toContain(
        'Notes column',
      );
    expect(overviews.get('mining')!.overview.howItWorks.join(' ')).toContain('Notes column');
  });

  it('words every how-it-works sentence one way: each is one of a fixed list, on all 18 pages', () => {
    // Written out here on purpose, not derived from the generator: a reworded or newly varied sentence fails.
    const known = new Set([
      'Enter your current level or XP and a goal.',
      'The calculator subtracts your current XP from the XP for the goal level to get the XP still needed, then divides that by the XP of each method, rounding up, to show how many actions each takes.',
      'Goals can go up to level 127, capped at 200,000,000 XP.',
      'The Category filter above the table narrows the list to one category.',
      'The lists on this page group the same methods by category and by the level that unlocks them, in bands of 20 levels.',
      'Where a method needs a quest, the table treats it as locked until you tick that quest in the Completed Quests panel.',
      'Quest ticks are saved in your browser, so they carry over between skills and visits.',
      'Ticking a piece of the outfit adds its percentage to the XP bonus applied to the methods in the table.',
      'Where the data lists the materials a method uses and the item it produces, the table uses Grand Exchange prices, once they load, to show material cost, output value and profit per action.',
      'Where the data lists the materials a method uses, the table uses Grand Exchange prices, once they load, to show material cost per action.',
      'GP/XP is the cost of the materials per XP, shown as a negative figure, and Total is that cost over the XP still needed.',
      'Where the data names the item a method produces, the table uses Grand Exchange prices, once they load, to show output value per action.',
      'GP/XP is that value per XP, and Total is that value over the XP still needed.',
      'The Notes column shows the short note the data holds for a method.',
    ]);
    const sentences = [...overviews.keys()].flatMap((slug) =>
      overviews
        .get(slug)!
        .overview.howItWorks.flatMap((paragraph) => paragraph.split(/(?<=\.)\s+(?=[A-Z])/))
        .map((sentence) => ({ slug, sentence })),
    );
    expect(overviews.size).toBe(18);
    expect(sentences.length).toBeGreaterThan(0);
    for (const { slug, sentence } of sentences)
      expect(known.has(sentence), `${slug}: ${sentence}`).toBe(true);
  });

  it('explains the price columns by what the data has: materials, output, both or neither', () => {
    const priceText = (slug: string) => overviews.get(slug)!.overview.howItWorks.join(' ');
    // Materials and output (cooking): the profit sentence.
    expect(priceText('cooking')).toContain(
      'Where the data lists the materials a method uses and the item it produces, the table uses Grand Exchange prices, once they load, to show material cost, output value and profit per action.',
    );
    // Only materials (prayer, firemaking, construction): GP/XP is a negative cost.
    for (const slug of ['prayer', 'firemaking', 'construction']) {
      expect(priceText(slug), slug).toContain(
        'GP/XP is the cost of the materials per XP, shown as a negative figure, and Total is that cost over the XP still needed.',
      );
      expect(priceText(slug), slug).not.toContain('output value');
    }
    // Only an output item (mining): its value per action and per XP.
    expect(priceText('mining')).toContain(
      'Where the data names the item a method produces, the table uses Grand Exchange prices, once they load, to show output value per action. GP/XP is that value per XP, and Total is that value over the XP still needed.',
    );
    // Neither (farming, agility, sailing, thieving): no price sentence at all.
    for (const slug of ['farming', 'agility', 'sailing', 'thieving'])
      expect(priceText(slug), slug).not.toContain('Grand Exchange prices');
  });

  it('writes list items without doubled brackets or a second colon after the label', () => {
    for (const [slug, { overview }] of overviews) {
      for (const section of overview.sections) {
        for (const item of section.items) {
          expect(item.text, `${slug}: ${item.label}`).not.toMatch(/\)\)|\(\w+\) \(\d+\)/);
          if (item.label) expect(item.text, `${slug}: ${item.label}`).not.toContain(':');
        }
      }
    }
    const herblore = overviews
      .get('herblore')!
      .overview.sections.find((s) => s.id === 'level-bands')!;
    expect(herblore.items[0].text).toContain('Guam potion (unf) at level 3');
    const gold = [...overviews.values()]
      .flatMap(({ overview }) => overview.sections.filter((s) => s.id === 'quests'))
      .flatMap((q) => q.items)
      .find((i) => i.label === "Legends' Quest");
    expect(gold).toBeTruthy();
    expect(gold!.text).toBe('unlocks 1 method, namely Gold bowl.');
  });

  it('never nests brackets or wraps a method name in brackets in a paragraph', () => {
    for (const [slug, { snapshot, overview }] of overviews) {
      const names = snapshot.actions.map((a) => a.name);
      for (const paragraph of paragraphsOf(overview)) {
        let depth = 0;
        let deepest = 0;
        for (const ch of paragraph) {
          if (ch === '(') deepest = Math.max(deepest, ++depth);
          if (ch === ')') depth--;
        }
        expect(deepest, `${slug}: ${paragraph}`).toBeLessThanOrEqual(1);
        expect(depth, `${slug}: ${paragraph}`).toBe(0);
        for (const name of names) expect(paragraph, `${slug}: ${name}`).not.toContain(`(${name})`);
      }
    }
  });

  it('names a method in at most two paragraphs of a page', () => {
    for (const [slug, { snapshot, overview }] of overviews) {
      const categories = new Set(snapshot.actions.map((a) => a.category));
      const names = snapshot.actions.map((a) => a.name).filter((name) => !categories.has(name));
      const counts = mentionCounts(paragraphsOf(overview), names);
      for (const [name, times] of counts) expect(times, `${slug}: ${name}`).toBeLessThanOrEqual(2);
    }
  });

  it('does not repeat the highest requirement or the lowest level as a FAQ', () => {
    for (const [slug, { snapshot, overview }] of overviews) {
      const minLevel = Math.min(...snapshot.actions.map((a) => a.levelRequired));
      const most = overview.faqs.find((f) => f.question.startsWith('Which level unlocks the most'));
      if (most) expect(most.answer, slug).not.toMatch(new RegExp(`^Level ${minLevel},`));
    }
    const farming = overviews.get('farming')!.overview;
    expect(farming.faqs.map((f) => f.question)).toEqual([
      'Which Farming crops take longest to grow in the data?',
      'How much XP is needed for level 99 in Farming?',
    ]);
    expect(farming.faqs[0].answer).toBe(
      'Redwood tree and Rosewood tree take longest, at 106h 40m each.',
    );
  });

  it('keeps list items apart where a name contains "and"', () => {
    for (const [slug, { overview }] of overviews) {
      expect(textOf(overview), slug).not.toContain('Egg and tomato and');
      expect(textOf(overview), slug).not.toMatch(/levels, levels/);
    }
  });

  it('flags exactly the skills in skill-content: only prayer words its levels as listed', () => {
    for (const [slug, { overview }] of overviews) {
      const listed = textOf(overview).includes('listed in the data');
      expect(listed, slug).toBe(slug === 'prayer');
    }
  });

  it('never calls anything the fastest or best', () => {
    for (const [slug, { overview }] of overviews) {
      expect(textOf(overview).toLowerCase(), slug).not.toMatch(
        /\b(fastest|best|quickest|optimal)\b/,
      );
    }
  });
});

describe('buildSkillOverview tied XP figures', () => {
  const fixture = (extra: Partial<SkillAction>[], slug = 'test') =>
    buildSkillOverview(
      slug,
      snapshotOf(
        extra.map((over, i) =>
          action({ name: `M${i + 1}`, levelRequired: i + 1, experience: 10, ...over }),
        ),
      ),
    );

  it('names a single highest method as before when nothing ties', () => {
    const overview = fixture([
      { name: 'Low', category: 'A', experience: 5 },
      { name: 'High', category: 'A', experience: 30 },
      { name: 'Mid', category: 'A', experience: 10 },
    ]);
    expect(sectionText(overview, 'categories')).toContain(
      'The highest XP per action here is High at 30 XP.',
    );
    expect(overview.intro[1]).toContain('The highest XP per action in our data is High at 30 XP');
  });

  it('words two tied methods in a category as one shared figure, in data order', () => {
    const overview = fixture([
      { name: 'Gold helmet', category: 'Gold', experience: 30 },
      { name: 'Gold bowl', category: 'Gold', experience: 30 },
      { name: 'Silver', category: 'Silver', experience: 12 },
    ]);
    const text = sectionText(overview, 'categories');
    expect(text).toContain(
      'The highest XP per action here is 30 XP, shared by Gold helmet and Gold bowl.',
    );
    expect(text).not.toContain('Gold bowl at 30 XP');
    expect(overview.intro[1]).toContain(
      'The highest XP per action in our data is 30 XP, shared by Gold helmet and Gold bowl.',
    );
  });

  it('names all of three tied methods, and the count with the first three for more', () => {
    const three = fixture([
      { name: 'A', experience: 7 },
      { name: 'B', experience: 7 },
      { name: 'C', experience: 7 },
      { name: 'D', experience: 1 },
    ]);
    expect(three.intro[1]).toContain('is 7 XP, shared by A, B and C.');
    const five = fixture([
      { name: 'A', experience: 7 },
      { name: 'B', experience: 7 },
      { name: 'C', experience: 7 },
      { name: 'D', experience: 7 },
      { name: 'E', experience: 7 },
      { name: 'F', experience: 1 },
    ]);
    expect(five.intro[1]).toContain('is 7 XP, shared by 5 methods, among them A, B and C.');
    expect(textOf(five)).not.toContain('E at 7 XP');
  });

  it('words a level band the same way', () => {
    const overview = fixture([
      { name: 'Sapphire', experience: 50 },
      { name: 'Symbol', experience: 50 },
      { name: 'Sickle', experience: 50 },
      { name: 'Opal', experience: 20 },
    ]);
    expect(sectionText(overview, 'level-bands')).toContain(
      'the highest XP per action is 50 XP, shared by Sapphire, Symbol and Sickle.',
    );
  });

  it('words the lowest XP figure as shared when several methods give it', () => {
    const rows = (lowNames: string[]) => [
      ...lowNames.map((name) => ({ name, experience: 2 })),
      { name: 'X', experience: 40 },
      { name: 'Y', experience: 60 },
      { name: 'Z', experience: 90 },
      { name: 'W', experience: 120 },
    ];
    const two = sectionText(fixture(rows(['L1', 'L2'])), 'data-notes');
    expect(two).toContain('The lowest XP figure in the Test data is 2 XP, shared by L1 and L2.');
    const many = sectionText(fixture(rows(['L1', 'L2', 'L3', 'L4'])), 'data-notes');
    expect(many).toContain(
      'The lowest XP figure in the Test data is 2 XP, shared by 4 methods, among them L1, L2 and L3.',
    );
    const one = sectionText(fixture(rows(['L1'])), 'data-notes');
    expect(one).toContain('The lowest XP figure in the Test data is 2 XP, for L1.');
  });

  it('words the range sentence the same way when there is no spread to describe', () => {
    const overview = fixture([
      { name: 'L1', experience: 2 },
      { name: 'L2', experience: 2 },
      { name: 'Top', experience: 50 },
    ]);
    expect(sectionText(overview, 'data-notes')).toContain(
      'The XP figures in the Test data run from 2 XP, shared by L1 and L2, up to 50 XP.',
    );
  });

  it('does not claim a single top method, or that it is also the highest level, when the top figure ties', () => {
    const overview = fixture([
      { name: 'A', experience: 5 },
      { name: 'B', experience: 30 },
      { name: 'C', experience: 30 },
    ]);
    expect(overview.intro[1]).toContain('is 30 XP, shared by B and C.');
    expect(overview.intro[1]).not.toContain('also the method with the highest level requirement');
    expect(overview.intro[0]).toContain('for C');
  });

  it('words the tied figures on the real pages as shared', async () => {
    const text = async (slug: string) =>
      textOf(buildSkillOverview(slug, (await loadSkillSnapshot(slug))!));
    expect(await text('smithing')).toContain(
      'The highest XP per action here is 30 XP, shared by Gold helmet and Gold bowl.',
    );
    expect(await text('smithing')).not.toContain('Gold bowl at 30 XP');
    expect(await text('cooking')).toContain('here is 40 XP, shared by Bread and Pitta bread.');
    expect(await text('herblore')).toContain(
      'The lowest XP figure in the Herblore data is 2 XP, shared by 8 methods, among them Divine super attack potion',
    );
    expect(await text('mining')).toContain(
      'The lowest XP figure in the Mining data is 5 XP, shared by 6 methods, among them Clay, Rune essence and Pure essence.',
    );
    expect(await text('construction')).toContain(
      'is 840 XP, shared by 4 methods, among them Mahogany table',
    );
  });
});

describe('buildSkillOverview price-lookup sentence', () => {
  const rows = (overs: Partial<SkillAction>[]) =>
    overs.map((over, i) =>
      action({ name: `R${i + 1}`, levelRequired: i + 1, itemId: 100 + i, ...over }),
    );

  it('says the rows name an item the table looks up a price for, not that they are Grand Exchange items', () => {
    const overview = buildSkillOverview('mining', snapshotOf(rows([{}, {}, {}, {}])));
    const text = sectionText(overview, 'data-notes');
    expect(text).toContain(
      'All 4 methods in the data name an item the table looks up a price for, among them R1, R2 and R3.',
    );
    expect(textOf(overview)).not.toContain('Grand Exchange item');
  });

  it('counts the rows that name one when only some do', () => {
    const overview = buildSkillOverview(
      'mining',
      snapshotOf(rows([{}, { itemId: undefined }, {}, { itemId: undefined }])),
    );
    expect(sectionText(overview, 'data-notes')).toContain(
      '2 of the 4 methods in the data name an item the table looks up a price for, among them R1 and R3.',
    );
    const one = buildSkillOverview('mining', snapshotOf(rows([{}, { itemId: undefined }])));
    expect(sectionText(one, 'data-notes')).toContain(
      '1 of the 2 methods in the data names an item the table looks up a price for',
    );
  });

  it('says "The one method" when the data has a single method, which names an item', () => {
    const overview = buildSkillOverview('mining', snapshotOf(rows([{}])));
    const text = sectionText(overview, 'data-notes');
    expect(text).toContain(
      'The one method in the data names an item the table looks up a price for: R1.',
    );
    expect(text).not.toContain('1 of the 1 method');
    expect(text).not.toContain('All 1 method');
  });

  it('takes its examples from rows whose note does not say untradeable, when there are such rows', () => {
    const overview = buildSkillOverview(
      'mining',
      snapshotOf(
        rows([
          { notes: 'Quest area; untradeable' },
          { notes: 'Untradeable' },
          {},
          { notes: 'Some other note' },
          {},
        ]),
      ),
    );
    const text = sectionText(overview, 'data-notes');
    expect(text).toContain('All 5 methods in the data name an item');
    expect(text).toContain('among them R3, R4 and R5.');
    expect(text).not.toMatch(/among them[^.]*\bR[12]\b/);
  });

  it('falls back to every row for the examples when all of them say untradeable', () => {
    const overview = buildSkillOverview(
      'mining',
      snapshotOf(
        rows([{ notes: 'untradeable' }, { notes: 'untradeable' }, { notes: 'untradeable' }]),
      ),
    );
    expect(sectionText(overview, 'data-notes')).toContain('among them R1 and R2.');
  });

  it('names no untradeable method as an example on any real page', () => {
    const slugs = ['fishing', 'hunter', 'mining', 'runecrafting', 'woodcutting'];
    return Promise.all(
      slugs.map(async (slug) => [slug, (await loadSkillSnapshot(slug))!] as const),
    ).then((pages) => {
      for (const [slug, snapshot] of pages) {
        const text = sectionText(buildSkillOverview(slug, snapshot), 'data-notes');
        const examples = /name an item the table looks up a price for, among them ([^.]*)\./.exec(
          text,
        );
        expect(examples, slug).toBeTruthy();
        for (const row of snapshot.actions.filter((a) => /untradeable/i.test(a.notes ?? ''))) {
          expect(examples![1], `${slug}: ${row.name}`).not.toContain(row.name);
        }
      }
    });
  });
});
