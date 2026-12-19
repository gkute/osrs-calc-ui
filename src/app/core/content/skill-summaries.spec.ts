import { calculatorSlugs } from '../data/skills';
import { loadSkillSnapshot } from '../data/skill-snapshot.loader';
import { levelColumnNotSkillLevel, showsLevelRange } from './skill-content';
import {
  categoriesLine,
  describeCategories,
  methodsLine,
  skillSummary,
  summarisedSlugs,
} from './skill-summaries';

describe('skill summaries', () => {
  it('has a summary for every calculator', () => {
    expect(summarisedSlugs).toEqual(calculatorSlugs);
  });

  it('matches each snapshot (method count and level range)', async () => {
    for (const slug of calculatorSlugs) {
      const snapshot = (await loadSkillSnapshot(slug))!;
      const summary = skillSummary(slug)!;
      const levels = snapshot.actions.map((a) => a.levelRequired);
      expect(summary.methodCount, slug).toBe(snapshot.actions.length);
      expect(summary.minLevel, slug).toBe(Math.min(...levels));
      expect(summary.maxLevel, slug).toBe(Math.max(...levels));
    }
  });

  it('describes the method count, level range and categories', () => {
    expect(methodsLine('mining')).toMatch(/^41 methods, levels 1 to 92$/);
    expect(categoriesLine('mining', 10)).toContain('Ore');
    expect(categoriesLine('mining', 2)).toMatch(/and \d+ more\.$/);
    expect(methodsLine('nope')).toBe('');
  });

  it('says "Categories:" when the list is complete, including exactly max + 1 categories', () => {
    const five = ['Ore', 'Gem', 'Essence', 'Clay', 'Sand'];
    expect(describeCategories(five, 4)).toBe('Categories: Ore, Gem, Essence, Clay and Sand.');
    expect(describeCategories(five.slice(0, 4), 4)).toBe('Categories: Ore, Gem, Essence and Clay.');
    expect(describeCategories([...five, 'Salt'], 4)).toBe(
      'Categories include Ore, Gem, Essence, Clay and 2 more.',
    );
    expect(describeCategories([], 4)).toBe('');
  });

  it('does not imply more categories than listed for skills with exactly five', () => {
    for (const slug of summarisedSlugs) {
      const { categories } = skillSummary(slug)!;
      if (categories.length === 5) expect(categoriesLine(slug), slug).toMatch(/^Categories: /);
      expect(categoriesLine(slug), slug).not.toMatch(/and 1 more/);
    }
  });

  it('shows the level range for every skill except those flagged in skill-content', () => {
    expect([...levelColumnNotSkillLevel]).toEqual(['prayer']);
    expect(showsLevelRange('prayer')).toBe(false);
    expect(showsLevelRange('Prayer')).toBe(false);
    expect(showsLevelRange('mining')).toBe(true);
    expect(methodsLine('prayer')).toMatch(/^\d+ methods$/);
    for (const slug of summarisedSlugs.filter((s) => s !== 'prayer'))
      expect(methodsLine(slug), slug).toMatch(/, levels? \d+/);
  });
});
