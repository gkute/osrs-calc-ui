import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, UrlSegment, convertToParamMap } from '@angular/router';
import { loadSkillSnapshot, skillSnapshotLoaders } from '../data/skill-snapshot.loader';
import { calculatorSlugs } from '../data/skills';
import { SkillSnapshotStore } from '../services/skill-snapshot.store';
import { SkillSnapshot } from '../models/osrs.models';
import { calculatorSlugMatch, skillDescription, skillSeoResolver, skillTitle } from './skill-seo';

describe('skill-seo', () => {
  const match = (...paths: string[]) =>
    TestBed.runInInjectionContext(() =>
      calculatorSlugMatch(
        {} as never,
        paths.map((p) => new UrlSegment(p, {})),
        {} as never,
      ),
    );

  const snapshot = (levels: number[], quests: string[] = []) =>
    ({
      skill: 'mining',
      actions: levels.map((levelRequired) => ({ levelRequired })),
      quests,
    }) as unknown as SkillSnapshot;

  it('matches only calculator slugs', () => {
    expect(match('skills', 'mining')).toBe(true);
    expect(match('skills', 'attack')).toBe(false);
    expect(match('skills', 'nope')).toBe(false);
    expect(match('skills')).toBe(false);
  });

  it('gives every calculator a distinct title and description', () => {
    const titles = new Set(calculatorSlugs.map(skillTitle));
    const descriptions = new Set(calculatorSlugs.map((s) => skillDescription(s)));
    expect(titles.size).toBe(18);
    expect(descriptions.size).toBe(18);
  });

  it('interpolates the method count and level range from the snapshot', () => {
    const description = skillDescription('mining', snapshot([1, 15, 85]));
    expect(description).toContain('3 Mining training methods from level 1 to 85');
    expect(skillTitle('runecrafting')).toContain('Runecrafting');
  });

  it('mentions quests only when the snapshot has some', async () => {
    expect(skillDescription('mining', snapshot([1, 15], ['Some Quest']))).toContain(
      'actions needed and quest requirements.',
    );
    const gated = {
      skill: 'mining',
      actions: [{ levelRequired: 1, questRequirement: 'Some Quest' }],
      quests: [],
    } as unknown as SkillSnapshot;
    expect(skillDescription('mining', gated)).toContain('quest requirements');
    const none = skillDescription('cooking', snapshot([1, 15]));
    expect(none).toContain('with XP per action and actions needed.');
    expect(none).not.toMatch(/quest/i);
    for (const slug of ['herblore', 'cooking', 'prayer', 'sailing', 'firemaking', 'woodcutting']) {
      const real = (await loadSkillSnapshot(slug))!;
      expect(skillDescription(slug, real), slug).not.toMatch(/quest/i);
    }
    const mining = (await loadSkillSnapshot('mining'))!;
    expect(skillDescription('mining', mining)).toContain('quest requirements');
  });

  it('leaves the level range out for a skill whose level column is not a skill level', async () => {
    const prayer = (await loadSkillSnapshot('prayer'))!;
    const description = skillDescription('prayer', prayer);
    expect(description).toContain(`Browse ${prayer.actions.length} Prayer training methods, with`);
    expect(description).not.toMatch(/level \d|levels \d/);
    expect(skillDescription('mining', snapshot([1, 85]))).toContain('from level 1 to 85');
  });

  it('omits the numbers when there is no snapshot', () => {
    expect(skillDescription('mining')).not.toMatch(/\d/);
    expect(skillDescription('mining', snapshot([]))).not.toMatch(/\d/);
  });

  it('the resolver builds the description from the real snapshot', async () => {
    const route = { paramMap: convertToParamMap({ skill: 'Mining' }) } as ActivatedRouteSnapshot;
    const seo = (await TestBed.runInInjectionContext(() =>
      skillSeoResolver(route, {} as never),
    )) as { description: string };
    expect(seo.description).toContain('Mining training methods from level 1 to');
    expect(TestBed.inject(SkillSnapshotStore).has('mining')).toBe(true);
  });

  describe('when the snapshot fails to load', () => {
    const original = skillSnapshotLoaders['mining'];
    afterEach(() => {
      skillSnapshotLoaders['mining'] = original;
    });

    it('the resolver still resolves, with the description variant without numbers', async () => {
      skillSnapshotLoaders['mining'] = () => Promise.reject(new Error('chunk load failed'));
      const route = { paramMap: convertToParamMap({ skill: 'mining' }) } as ActivatedRouteSnapshot;
      // TestBed is reset per test, so the root SkillSnapshotStore starts empty and cannot mask this.
      expect(TestBed.inject(SkillSnapshotStore).has('mining')).toBe(false);
      const seo = (await TestBed.runInInjectionContext(() =>
        skillSeoResolver(route, {} as never),
      )) as { description: string };
      expect(seo.description).toBe(skillDescription('mining'));
      expect(seo.description).not.toMatch(/\d/);
    });
  });
});
