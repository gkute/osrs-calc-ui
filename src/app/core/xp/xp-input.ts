import { MAX_VIRTUAL_LEVEL, MAX_XP, getLevelForXp, getXpForLevel } from './xp-table';

/** A level together with the XP that goes with it. */
export interface XpPoint {
  level: number;
  xp: number;
}

const NUMBER_TEXT = /^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/i;

/**
 * Parses a number typed into a box or given in the query string and drops any fraction. Accepts what
 * `type="number"` accepts ("1e3" is 1000); undefined for empty, non-numeric or non-finite text.
 */
export function parseWhole(raw: string | null | undefined): number | undefined {
  const text = (raw ?? '').trim();
  if (!NUMBER_TEXT.test(text)) return undefined;
  const value = Number(text);
  return Number.isFinite(value) ? Math.trunc(value) : undefined;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(value, max));
}

/** The point for a level, clamped to 1..127, with the XP that level starts at. */
export function pointForLevel(level: number): XpPoint {
  const clamped = clamp(level, 1, MAX_VIRTUAL_LEVEL);
  return { level: clamped, xp: getXpForLevel(clamped) };
}

/** The point for an XP figure, clamped to 0..200M, with the level that XP is in. */
export function pointForXp(xp: number): XpPoint {
  const clamped = clamp(xp, 0, MAX_XP);
  return { level: getLevelForXp(clamped), xp: clamped };
}

/**
 * The starting point for a calculator link. XP is the source of truth: the hiscores cap a level at 99
 * while XP runs to 200M, and a link can carry numbers that disagree. A level is used only when there
 * is no XP, and then XP is derived from it. Undefined when the link has neither.
 */
export function startingPoint(
  level: number | undefined,
  xp: number | undefined,
): XpPoint | undefined {
  if (xp !== undefined) return pointForXp(xp);
  if (level !== undefined) return pointForLevel(level);
  return undefined;
}

/** The default goal for a starting point: the next level up (the same level at the cap). */
export function nextLevelGoal(current: XpPoint): XpPoint {
  return pointForLevel(current.level + 1);
}

/** The goal, or the next level up when the goal is no longer above the starting point. */
export function goalAbove(current: XpPoint, goal: XpPoint): XpPoint {
  return goal.xp > current.xp ? goal : nextLevelGoal(current);
}
