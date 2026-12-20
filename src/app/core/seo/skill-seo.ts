import { inject } from '@angular/core';
import { CanMatchFn, ResolveFn, UrlSegment } from '@angular/router';
import { joinList } from '../content/format';
import { showsLevelRange } from '../content/skill-content';
import { isCalculatorSlug, skills } from '../data/skills';
import { SkillSnapshot } from '../models/osrs.models';
import { ensureSkillSnapshot } from '../services/skill-snapshot.resolver';
import { SkillSnapshotStore } from '../services/skill-snapshot.store';
import { RouteSeo } from './seo-title.strategy';

export function skillDisplayName(slug: string): string {
  return skills.find((s) => s.slug === slug)?.name ?? slug.charAt(0).toUpperCase() + slug.slice(1);
}

export function skillTitle(slug: string): string {
  return `OSRS ${skillDisplayName(slug)} Calculator - XP and Training Methods`;
}

/**
 * Page description for a calculator. The method count and level range come from its snapshot; the
 * level range is left out for skills whose level column is not shown as a skill level, and quests are
 * mentioned only when the data has some.
 */
export function skillDescription(slug: string, snapshot?: SkillSnapshot | null): string {
  const name = skillDisplayName(slug);
  const levels = snapshot?.actions.map((a) => a.levelRequired) ?? [];
  let detail = '';
  if (levels.length) {
    const hasQuests =
      !!snapshot &&
      (snapshot.quests.length > 0 || snapshot.actions.some((a) => a.questRequirement));
    const features = [
      'XP per action',
      'actions needed',
      ...(hasQuests ? ['quest requirements'] : []),
    ];
    const range = showsLevelRange(slug)
      ? ` from level ${Math.min(...levels)} to ${Math.max(...levels)}`
      : '';
    detail = ` Browse ${levels.length} ${name} training methods${range}, with ${joinList(features)}.`;
  }
  return `Work out the XP and actions needed to reach your goal ${name} level in Old School RuneScape.${detail}`;
}

/** Only calculator slugs match `skills/:skill`; anything else falls through to the 404 page. */
export const calculatorSlugMatch: CanMatchFn = (_route, segments: UrlSegment[]) =>
  isCalculatorSlug(segments[1]?.path);

export const skillTitleResolver: ResolveFn<string> = (route) =>
  skillTitle(route.paramMap.get('skill') ?? '');

/**
 * Resolvers run concurrently, so this does not rely on `skillSnapshotResolver` having finished: both
 * go through {@link ensureSkillSnapshot} (the dynamic import is cached, so the chunk loads once).
 */
export const skillSeoResolver: ResolveFn<RouteSeo> = async (route) => {
  const slug = (route.paramMap.get('skill') ?? '').toLowerCase();
  // A load failure is handled (reload/recovery) by skillSnapshotResolver; here it only costs the detail.
  const snapshot = await ensureSkillSnapshot(inject(SkillSnapshotStore), slug).catch(() => null);
  return { description: skillDescription(slug, snapshot) };
};
