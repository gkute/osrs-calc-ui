import { calculatorSlugs, skills, isCalculatorSlug, outfitSlugs } from './skills';
import { loadSkillSnapshot, skillSnapshotLoaders } from './skill-snapshot.loader';
import summary from './snapshots/skills-summary.json';
import meta from './snapshots/meta.json';

describe('skill snapshots', () => {
  it('has 18 calculator skills out of 25 registry entries (24 skills plus Overall)', () => {
    expect(calculatorSlugs.length).toBe(18);
    expect(skills.length).toBe(25);
    expect(skills[0].name).toBe('Overall');
    expect(skills.filter((s) => s.hasCalculator).map((s) => s.slug)).toEqual(
      [...calculatorSlugs].sort(
        (a, b) => skills.findIndex((s) => s.slug === a) - skills.findIndex((s) => s.slug === b),
      ),
    );
  });

  it('isCalculatorSlug only accepts calculator slugs', () => {
    expect(isCalculatorSlug('mining')).toBe(true);
    expect(isCalculatorSlug('attack')).toBe(false);
    expect(isCalculatorSlug('nope')).toBe(false);
    expect(isCalculatorSlug(null)).toBe(false);
  });

  it('every hasCalculator slug has a loader and vice versa', () => {
    expect(Object.keys(skillSnapshotLoaders).sort()).toEqual([...calculatorSlugs].sort());
  });

  for (const slug of calculatorSlugs) {
    it(`snapshot for ${slug} has actions and matches the summary`, async () => {
      const snapshot = await loadSkillSnapshot(slug);
      expect(snapshot).not.toBeNull();
      expect(snapshot!.skill).toBe(slug);
      expect(snapshot!.actions.length).toBeGreaterThan(0);
      expect(JSON.stringify(snapshot!.actions)).not.toContain(':null');
      expect((summary as Record<string, { methodCount: number }>)[slug].methodCount).toBe(
        snapshot!.actions.length,
      );
    });
  }

  it('loads unknown skills as null and is case-insensitive', async () => {
    expect(await loadSkillSnapshot('nope')).toBeNull();
    expect((await loadSkillSnapshot('Mining'))?.skill).toBe('mining');
  });

  it('farming keeps hh:mm:ss growth times and has patches; prayer has bonuses', async () => {
    const farming = await loadSkillSnapshot('farming');
    expect(farming!.farmingPatches!.herbPatches.length).toBeGreaterThan(0);
    expect(
      farming!.actions.some((a) => a.growthTime && /^\d{2}:\d{2}:\d{2}$/.test(a.growthTime)),
    ).toBe(true);
    const prayer = await loadSkillSnapshot('prayer');
    expect(prayer!.prayerBonuses!.length).toBeGreaterThan(0);
  });

  it('meta has a generation date and source', () => {
    expect(Number.isNaN(Date.parse(meta.generatedAt))).toBe(false);
    expect(meta.source).toContain('/api');
  });
});

describe('outfitSlugs', () => {
  it('lists exactly the calculators whose snapshot has an outfit', async () => {
    const withOutfit: string[] = [];
    for (const slug of calculatorSlugs) {
      const snapshot = await loadSkillSnapshot(slug);
      if (snapshot?.outfit) withOutfit.push(slug);
    }
    expect([...outfitSlugs].sort()).toEqual(withOutfit.sort());
  });
});
