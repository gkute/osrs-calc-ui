// OSRS XP table (level 1-99, then virtual levels 100-126, index 127 = 200m max)
export const XP_TABLE: number[] = (() => {
  const table = [0, 0]; // index 0 unused, level 1 = 0 xp
  for (let level = 2; level <= 126; level++) {
    let xp = 0;
    for (let i = 1; i < level; i++) {
      xp += Math.floor(i + 300 * Math.pow(2, i / 7));
    }
    table.push(Math.floor(xp / 4));
  }
  table.push(200_000_000); // index 127 = 200m XP cap
  return table;
})();

export const MAX_VIRTUAL_LEVEL = 127;
export const MAX_XP = 200_000_000;

export function getXpForLevel(level: number): number {
  if (level <= 1) return 0;
  if (level >= MAX_VIRTUAL_LEVEL) return MAX_XP;
  return XP_TABLE[level];
}

export function getLevelForXp(xp: number): number {
  if (xp >= MAX_XP) return MAX_VIRTUAL_LEVEL;
  for (let lvl = MAX_VIRTUAL_LEVEL; lvl >= 1; lvl--) {
    if (xp >= XP_TABLE[lvl]) return lvl;
  }
  return 1;
}

export function isVirtualLevel(level: number): boolean {
  return level > 99;
}
