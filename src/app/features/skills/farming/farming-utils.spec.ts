import { FarmingPatch } from '../../../core/models/osrs.models';
import {
  accessiblePatchCount,
  isPatchAccessible,
  parseGrowthHours,
  totalPatchCount,
} from './farming-utils';

describe('parseGrowthHours', () => {
  it('reads plain hh:mm:ss', () => {
    expect(parseGrowthHours('04:00:00')).toBe(4);
    expect(parseGrowthHours('01:20:00')).toBeCloseTo(1 + 20 / 60);
    expect(parseGrowthHours('00:00:30')).toBeCloseTo(30 / 3600);
  });

  it('reads a day prefix as whole days', () => {
    expect(parseGrowthHours('2.10:40:00')).toBeCloseTo(2 * 24 + 10 + 40 / 60);
    expect(parseGrowthHours('4.10:40:00')).toBeCloseTo(106 + 40 / 60);
    expect(parseGrowthHours('3.13:20:00')).toBeCloseTo(85 + 20 / 60);
  });

  it('ignores fractional seconds', () => {
    expect(parseGrowthHours('01:00:00.5000000')).toBe(1);
  });

  it('is 0 for missing or malformed text', () => {
    for (const text of [
      undefined,
      '',
      '   ',
      'abc',
      '10:40',
      '1:2:3',
      '2.10:40',
      '-1:00:00',
      '1h 20m',
    ]) {
      expect(parseGrowthHours(text), String(text)).toBe(0);
    }
  });
});

describe('patch access', () => {
  const patch = (over: Partial<FarmingPatch>): FarmingPatch => ({
    location: 'L',
    patchType: 'Herb',
    farmingLevelRequired: 10,
    patchCount: 1,
    ...over,
  });

  it('needs the level and, where listed, the ticked quest', () => {
    expect(isPatchAccessible(patch({}), 9, new Set())).toBe(false);
    expect(isPatchAccessible(patch({}), 10, new Set())).toBe(true);
    const quest = patch({ questRequired: 'Q' });
    expect(isPatchAccessible(quest, 50, new Set())).toBe(false);
    expect(isPatchAccessible(quest, 50, new Set(['Q']))).toBe(true);
  });

  it('counts every patch at an accessible location', () => {
    const list = [patch({ patchCount: 2 }), patch({ farmingLevelRequired: 99 }), patch({})];
    expect(accessiblePatchCount(list, 50, new Set())).toBe(3);
  });
});

describe('totalPatchCount', () => {
  const at = (patchCount: number | undefined): FarmingPatch =>
    ({ location: 'X', patchType: 'Hardwood', farmingLevelRequired: 1, patchCount }) as FarmingPatch;

  it("adds up each location's patch count, defaulting to one", () => {
    expect(totalPatchCount([at(3), at(1), at(undefined)])).toBe(5);
    expect(totalPatchCount([])).toBe(0);
  });
});
