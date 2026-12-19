import { SkillSnapshot } from '../models/osrs.models';

type SnapshotImporter = () => Promise<{ default: unknown }>;

/**
 * One literal `import()` per skill so the bundler emits a lazy chunk for each snapshot
 * (a variable path would not be bundled).
 */
export const skillSnapshotLoaders: Record<string, SnapshotImporter> = {
  agility: () => import('./snapshots/agility.json'),
  construction: () => import('./snapshots/construction.json'),
  cooking: () => import('./snapshots/cooking.json'),
  crafting: () => import('./snapshots/crafting.json'),
  farming: () => import('./snapshots/farming.json'),
  firemaking: () => import('./snapshots/firemaking.json'),
  fishing: () => import('./snapshots/fishing.json'),
  fletching: () => import('./snapshots/fletching.json'),
  herblore: () => import('./snapshots/herblore.json'),
  hunter: () => import('./snapshots/hunter.json'),
  magic: () => import('./snapshots/magic.json'),
  mining: () => import('./snapshots/mining.json'),
  prayer: () => import('./snapshots/prayer.json'),
  runecrafting: () => import('./snapshots/runecrafting.json'),
  sailing: () => import('./snapshots/sailing.json'),
  smithing: () => import('./snapshots/smithing.json'),
  thieving: () => import('./snapshots/thieving.json'),
  woodcutting: () => import('./snapshots/woodcutting.json'),
};

/** Loads the committed snapshot for a skill slug, or null when the skill has none. */
export async function loadSkillSnapshot(slug: string): Promise<SkillSnapshot | null> {
  const loader = skillSnapshotLoaders[slug.toLowerCase()];
  if (!loader) return null;
  const module = await loader();
  return module.default as SkillSnapshot;
}
