import { FarmingPatch } from '../../../core/models/osrs.models';

/**
 * Hours in a growth time as the API writes it: a .NET `TimeSpan`, `hh:mm:ss` or, from one day up,
 * `d.hh:mm:ss` ("2.10:40:00" is 2 days 10 hours 40 minutes). Anything else, including no text, is 0.
 */
export function parseGrowthHours(growthTime: string | undefined): number {
  const match = /^(?:(\d+)\.)?(\d+):(\d{2}):(\d{2})(?:\.\d+)?$/.exec(growthTime?.trim() ?? '');
  if (!match) return 0;
  const [days, hours, minutes, seconds] = [match[1], match[2], match[3], match[4]].map((part) =>
    Number(part ?? 0),
  );
  return days * 24 + hours + minutes / 60 + seconds / 3600;
}

/** True when the player's Farming level and ticked quests meet the patch's requirements. */
export function isPatchAccessible(
  patch: FarmingPatch,
  farmingLevel: number,
  completedQuests: ReadonlySet<string>,
): boolean {
  if (farmingLevel < patch.farmingLevelRequired) return false;
  return !patch.questRequired || completedQuests.has(patch.questRequired);
}

/** The number of individual patches the player can use (a location may hold several). */
export function accessiblePatchCount(
  patches: readonly FarmingPatch[],
  farmingLevel: number,
  completedQuests: ReadonlySet<string>,
): number {
  return patches.reduce(
    (sum, patch) =>
      sum + (isPatchAccessible(patch, farmingLevel, completedQuests) ? (patch.patchCount ?? 1) : 0),
    0,
  );
}

/** The number of individual patches across `patches`, accessible or not (a location may hold several). */
export function totalPatchCount(patches: readonly FarmingPatch[]): number {
  return patches.reduce((sum, patch) => sum + (patch.patchCount ?? 1), 0);
}
