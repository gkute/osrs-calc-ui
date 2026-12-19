import { SkillAction } from '../models/osrs.models';

/**
 * Where a row's `itemId` is not what the method produces. `skill` is the lower-case slug; without a
 * `category` the rule covers every row of the skill.
 *
 * - farming: `itemId` is not a product of the method (for entries with a sapling item it equals that
 *   item, which is a cost, not a yield).
 * - hunter, "Birdhouse": `itemId` is the bird house item, named by the method itself; the method
 *   consumes it, so its price is not an output.
 * - magic, "Enchant Bolt": the method names say "(×10)", the XP is per cast and `itemId` is one bolt,
 *   so its price is neither the output value nor a profit.
 *
 * `scripts/verify-prerender.mjs` mirrors this list (it cannot import TypeScript): change both together.
 */
export const NON_PRODUCT_ITEMS: readonly { skill: string; category?: string }[] = [
  { skill: 'farming' },
  { skill: 'hunter', category: 'Birdhouse' },
  { skill: 'magic', category: 'Enchant Bolt' },
];

/** Whether the row's `itemId` is a product (an item the method yields), by the data in `NON_PRODUCT_ITEMS`. */
export function itemIsProduct(skill: string, action: SkillAction): boolean {
  const slug = skill.toLowerCase();
  return !NON_PRODUCT_ITEMS.some(
    (rule) =>
      rule.skill === slug && (rule.category === undefined || rule.category === action.category),
  );
}

/**
 * The id of the item a row produces, the one whose Grand Exchange price is its output; undefined when
 * the row has none. That is `outputItemId` when present, otherwise `itemId` only when the row has no
 * ingredients (with ingredients `itemId` is the consumed or icon item) and the item is a product.
 * The single rule behind the methods table, the generated page text and the verify script.
 */
export function outputItemId(skill: string, action: SkillAction): number | undefined {
  if (action.outputItemId != null) return action.outputItemId;
  if ((action.ingredients ?? []).length > 0) return undefined;
  return itemIsProduct(skill, action) ? (action.itemId ?? undefined) : undefined;
}
