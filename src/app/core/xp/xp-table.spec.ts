import {
  MAX_VIRTUAL_LEVEL,
  MAX_XP,
  XP_TABLE,
  getLevelForXp,
  getXpForLevel,
  isVirtualLevel,
} from './xp-table';

describe('xp-table', () => {
  it('level 1 needs 0 xp', () => {
    expect(getXpForLevel(1)).toBe(0);
  });

  it('level 2 needs 83 xp', () => {
    expect(getXpForLevel(2)).toBe(83);
  });

  it('level 99 needs 13,034,431 xp', () => {
    expect(getXpForLevel(99)).toBe(13_034_431);
  });

  it('clamps levels below 1 to 0 xp', () => {
    expect(getXpForLevel(0)).toBe(0);
    expect(getXpForLevel(-5)).toBe(0);
  });

  it('the maximum virtual level maps to the 200M cap', () => {
    expect(getXpForLevel(MAX_VIRTUAL_LEVEL)).toBe(MAX_XP);
    expect(getXpForLevel(500)).toBe(MAX_XP);
    expect(XP_TABLE[MAX_VIRTUAL_LEVEL]).toBe(200_000_000);
  });

  it('getLevelForXp round-trips with getXpForLevel for every level', () => {
    for (let level = 1; level <= MAX_VIRTUAL_LEVEL; level++) {
      expect(getLevelForXp(getXpForLevel(level))).toBe(level);
    }
  });

  it('getLevelForXp is one level lower just below a threshold', () => {
    expect(getLevelForXp(82)).toBe(1);
    expect(getLevelForXp(83)).toBe(2);
    expect(getLevelForXp(13_034_430)).toBe(98);
  });

  it('getLevelForXp caps at the maximum virtual level', () => {
    expect(getLevelForXp(MAX_XP)).toBe(MAX_VIRTUAL_LEVEL);
    expect(getLevelForXp(MAX_XP + 1)).toBe(MAX_VIRTUAL_LEVEL);
  });

  it('isVirtualLevel is true only above 99', () => {
    expect(isVirtualLevel(99)).toBe(false);
    expect(isVirtualLevel(100)).toBe(true);
  });
});
