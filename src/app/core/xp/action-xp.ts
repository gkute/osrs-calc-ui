import { SkillAction } from '../models/osrs.models';

/**
 * The XP a method gives, as the data states it: `experience`, or for farming the combined planting
 * and harvest XP (`totalXp`, which the API computes as `plantXp + harvestXp`). 0 when the entry has
 * neither.
 */
export function xpOf(action: SkillAction): number {
  return action.experience ?? action.totalXp ?? 0;
}

/** True when the entry carries an XP figure at all (a 0 counts; a missing figure does not). */
export function hasXpFigure(action: SkillAction): boolean {
  return action.experience != null || action.totalXp != null;
}
