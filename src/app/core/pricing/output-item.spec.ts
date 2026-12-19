import { SkillAction } from '../models/osrs.models';
import { NON_PRODUCT_ITEMS, itemIsProduct, outputItemId } from './output-item';

const row = (extra: Partial<SkillAction> = {}): SkillAction => ({
  name: 'Row',
  category: 'Cat',
  levelRequired: 1,
  ...extra,
});

describe('outputItemId', () => {
  it('prefers outputItemId, with or without ingredients and whatever itemId is', () => {
    const ingredient = { name: 'Thing', itemId: 5, quantity: 1 };
    expect(outputItemId('herblore', row({ outputItemId: 9, itemId: 3 }))).toBe(9);
    expect(outputItemId('herblore', row({ outputItemId: 9, ingredients: [ingredient] }))).toBe(9);
    // Even where itemId is not a product, an explicit outputItemId stands.
    expect(outputItemId('farming', row({ outputItemId: 9, itemId: 3 }))).toBe(9);
  });

  it('uses itemId for a product row with no ingredients', () => {
    expect(outputItemId('mining', row({ itemId: 436 }))).toBe(436);
    expect(outputItemId('mining', row({ itemId: 436, ingredients: [] }))).toBe(436);
  });

  it('does not use itemId when the row has ingredients (it is the consumed or icon item)', () => {
    const bones = { name: 'Bones', itemId: 526, quantity: 1 };
    expect(outputItemId('prayer', row({ itemId: 526, ingredients: [bones] }))).toBeUndefined();
  });

  it('is undefined for a row with no item at all', () => {
    expect(outputItemId('thieving', row())).toBeUndefined();
  });

  it('does not use itemId for a skill or category whose itemId is not a product', () => {
    expect(outputItemId('farming', row({ itemId: 5318, category: 'Allotment' }))).toBeUndefined();
    expect(outputItemId('Farming', row({ itemId: 5318 }))).toBeUndefined();
    expect(outputItemId('hunter', row({ itemId: 21512, category: 'Birdhouse' }))).toBeUndefined();
    expect(outputItemId('magic', row({ itemId: 9236, category: 'Enchant Bolt' }))).toBeUndefined();
  });

  it('keeps the default for the other categories of those skills', () => {
    expect(outputItemId('hunter', row({ itemId: 10088, category: 'Bird Snare' }))).toBe(10088);
    expect(outputItemId('magic', row({ itemId: 1, category: 'Enchant' }))).toBe(1);
  });
});

describe('itemIsProduct', () => {
  it('is true by default, whatever the skill name casing', () => {
    expect(itemIsProduct('mining', row({ itemId: 1 }))).toBe(true);
    expect(itemIsProduct('Mining', row())).toBe(true);
  });

  it('is false for every row of a skill listed without a category', () => {
    expect(itemIsProduct('farming', row({ category: 'Herb' }))).toBe(false);
    expect(itemIsProduct('Farming', row({ category: 'Tree' }))).toBe(false);
  });

  it('is false only for the listed category of a skill listed with one', () => {
    expect(itemIsProduct('hunter', row({ category: 'Birdhouse' }))).toBe(false);
    expect(itemIsProduct('hunter', row({ category: 'Box Trap' }))).toBe(true);
    expect(itemIsProduct('magic', row({ category: 'Enchant Bolt' }))).toBe(false);
    expect(itemIsProduct('magic', row({ category: 'Alchemy' }))).toBe(true);
    // The category name alone, under another skill, changes nothing.
    expect(itemIsProduct('fletching', row({ category: 'Bolt' }))).toBe(true);
    expect(itemIsProduct('mining', row({ category: 'Birdhouse' }))).toBe(true);
  });

  it('lists lower-case skill slugs', () => {
    for (const rule of NON_PRODUCT_ITEMS) expect(rule.skill).toBe(rule.skill.toLowerCase());
  });
});
