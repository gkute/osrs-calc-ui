import {
  clamp,
  goalAbove,
  nextLevelGoal,
  parseWhole,
  pointForLevel,
  pointForXp,
  startingPoint,
} from './xp-input';
import { MAX_XP, getXpForLevel } from './xp-table';

describe('parseWhole', () => {
  it('reads whole numbers, signs and surrounding spaces', () => {
    expect(parseWhole('40')).toBe(40);
    expect(parseWhole(' 40 ')).toBe(40);
    expect(parseWhole('+7')).toBe(7);
    expect(parseWhole('-5')).toBe(-5);
    expect(parseWhole('0')).toBe(0);
  });

  it('drops a fraction towards zero', () => {
    expect(parseWhole('60.7')).toBe(60);
    expect(parseWhole('-60.7')).toBe(-60);
    expect(parseWhole('.5')).toBe(0);
    expect(parseWhole('5.')).toBe(5);
  });

  it('reads exponent notation like a number box (1e3 is 1000)', () => {
    expect(parseWhole('1e3')).toBe(1000);
    expect(parseWhole('2E4')).toBe(20000);
    expect(parseWhole('1e-1')).toBe(0);
  });

  it('is undefined for empty, missing, non-numeric and non-finite text', () => {
    for (const raw of [
      '',
      '   ',
      null,
      undefined,
      'abc',
      '12abc',
      '1,000',
      '--5',
      'NaN',
      '1e999',
    ]) {
      expect(parseWhole(raw), String(raw)).toBeUndefined();
    }
  });

  it('keeps a huge number as a number for the caller to clamp', () => {
    expect(parseWhole('99999999999')).toBe(99_999_999_999);
  });
});

describe('clamp', () => {
  it('limits a value to the range', () => {
    expect(clamp(5, 1, 10)).toBe(5);
    expect(clamp(-5, 1, 10)).toBe(1);
    expect(clamp(50, 1, 10)).toBe(10);
  });
});

describe('pointForLevel', () => {
  it('pairs a level with the XP it starts at', () => {
    expect(pointForLevel(50)).toEqual({ level: 50, xp: getXpForLevel(50) });
    expect(pointForLevel(99)).toEqual({ level: 99, xp: 13_034_431 });
  });

  it('clamps to levels 1 to 127', () => {
    expect(pointForLevel(-5)).toEqual({ level: 1, xp: 0 });
    expect(pointForLevel(0)).toEqual({ level: 1, xp: 0 });
    expect(pointForLevel(150)).toEqual({ level: 127, xp: MAX_XP });
    expect(pointForLevel(99_999_999_999)).toEqual({ level: 127, xp: MAX_XP });
  });
});

describe('pointForXp', () => {
  it('pairs an XP figure with the level it is in', () => {
    expect(pointForXp(37224)).toEqual({ level: 40, xp: 37224 });
    expect(pointForXp(101332).level).toBe(49);
    expect(pointForXp(101333).level).toBe(50);
  });

  it('clamps to 0 to 200M', () => {
    expect(pointForXp(-100)).toEqual({ level: 1, xp: 0 });
    expect(pointForXp(999_999_999)).toEqual({ level: 127, xp: MAX_XP });
  });

  it('lets XP past 13,034,431 run into the virtual levels', () => {
    expect(pointForXp(50_000_000).level).toBe(112);
  });
});

describe('startingPoint', () => {
  it('derives XP from a level when there is no XP', () => {
    expect(startingPoint(50, undefined)).toEqual({ level: 50, xp: getXpForLevel(50) });
  });

  it('derives the level from XP when there is no level', () => {
    expect(startingPoint(undefined, 101333)).toEqual({ level: 50, xp: 101333 });
  });

  it('lets the XP win when both are given and disagree', () => {
    expect(startingPoint(50, 10)).toEqual({ level: 1, xp: 10 });
    expect(startingPoint(99, 50_000_000)).toEqual({ level: 112, xp: 50_000_000 });
    expect(startingPoint(10, 200_000_000)).toEqual({ level: 127, xp: MAX_XP });
  });

  it('keeps a consistent level and XP pair as it is', () => {
    expect(startingPoint(50, 101333)).toEqual({ level: 50, xp: 101333 });
    expect(startingPoint(40, 37224)).toEqual({ level: 40, xp: 37224 });
  });

  it('clamps whichever number is used', () => {
    expect(startingPoint(undefined, -100)).toEqual({ level: 1, xp: 0 });
    expect(startingPoint(-3, undefined)).toEqual({ level: 1, xp: 0 });
    expect(startingPoint(9999, undefined)).toEqual({ level: 127, xp: MAX_XP });
  });

  it('is undefined when the link has neither number', () => {
    expect(startingPoint(undefined, undefined)).toBeUndefined();
  });
});

describe('nextLevelGoal and goalAbove', () => {
  it('aims at the next level, and stays at the top level at the cap', () => {
    expect(nextLevelGoal({ level: 40, xp: 37224 })).toEqual(pointForLevel(41));
    expect(nextLevelGoal(pointForLevel(127))).toEqual(pointForLevel(127));
  });

  it('keeps a goal that is above the starting point, even inside the same level', () => {
    const current = pointForXp(101333);
    const goal = pointForXp(102333);
    expect(goalAbove(current, goal)).toBe(goal);
  });

  it('moves a goal that is at or below the starting point to the next level', () => {
    const current = pointForXp(101333);
    expect(goalAbove(current, pointForXp(101333))).toEqual(pointForLevel(51));
    expect(goalAbove(current, pointForLevel(10))).toEqual(pointForLevel(51));
  });
});
