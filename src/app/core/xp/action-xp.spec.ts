import { SkillAction } from '../models/osrs.models';
import { hasXpFigure, xpOf } from './action-xp';

const entry = (over: Partial<SkillAction>): SkillAction => ({
  name: 'Entry',
  category: 'A',
  levelRequired: 1,
  ...over,
});

describe('xpOf', () => {
  it('uses experience when the entry has it', () => {
    expect(xpOf(entry({ experience: 12.5 }))).toBe(12.5);
  });

  it('prefers experience over totalXp when both exist', () => {
    expect(xpOf(entry({ experience: 5, totalXp: 17 }))).toBe(5);
  });

  it('falls back to totalXp when there is no experience', () => {
    expect(xpOf(entry({ totalXp: 17 }))).toBe(17);
  });

  it('keeps an experience of 0 rather than falling back to totalXp', () => {
    expect(xpOf(entry({ experience: 0, totalXp: 17 }))).toBe(0);
  });

  it('is 0 when the entry has neither figure', () => {
    expect(xpOf(entry({}))).toBe(0);
  });
});

describe('hasXpFigure', () => {
  it('is true for an experience figure, and for a totalXp figure alone', () => {
    expect(hasXpFigure(entry({ experience: 10 }))).toBe(true);
    expect(hasXpFigure(entry({ totalXp: 17 }))).toBe(true);
  });

  it('counts 0 as a figure', () => {
    expect(hasXpFigure(entry({ experience: 0 }))).toBe(true);
    expect(hasXpFigure(entry({ totalXp: 0 }))).toBe(true);
  });

  it('is false when the entry has neither field', () => {
    expect(hasXpFigure(entry({}))).toBe(false);
  });
});
