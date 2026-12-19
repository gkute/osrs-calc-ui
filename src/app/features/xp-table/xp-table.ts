import { DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MAX_VIRTUAL_LEVEL, MAX_XP, getXpForLevel } from '../../core/xp/xp-table';
import { Breadcrumbs, Crumb } from '../../shared/components/breadcrumbs/breadcrumbs';

/** The highest level before virtual levels (matches `isVirtualLevel`, which is true above it). */
const LAST_REAL_LEVEL = 99;

interface LevelRow {
  level: number;
  xp: number;
  /** XP from this level to the next; null on the last row. */
  toNext: number | null;
}

function rowsFor(from: number, to: number): LevelRow[] {
  const rows: LevelRow[] = [];
  for (let level = from; level <= to; level++) {
    rows.push({
      level,
      xp: getXpForLevel(level),
      toNext: level < MAX_VIRTUAL_LEVEL ? getXpForLevel(level + 1) - getXpForLevel(level) : null,
    });
  }
  return rows;
}

@Component({
  selector: 'app-xp-table',
  imports: [DecimalPipe, RouterLink, Breadcrumbs],
  templateUrl: './xp-table.html',
  host: { class: 'container page' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class XpTable {
  readonly crumbs: Crumb[] = [
    { label: 'Home', path: '/' },
    { label: 'XP table', path: '/xp-table' },
  ];

  readonly lastRealLevel = LAST_REAL_LEVEL;
  readonly firstVirtualLevel = LAST_REAL_LEVEL + 1;
  readonly maxLevel = MAX_VIRTUAL_LEVEL;
  /** The last row that is a level; the row after it is the XP cap, not a level. */
  readonly lastVirtualLevel = MAX_VIRTUAL_LEVEL - 1;
  readonly maxXp = MAX_XP;
  readonly xpFor99 = getXpForLevel(LAST_REAL_LEVEL);

  /** The first level whose XP is at least half of the XP needed for level 99. */
  readonly halfwayLevel =
    rowsFor(1, LAST_REAL_LEVEL).find((r) => r.xp * 2 >= getXpForLevel(LAST_REAL_LEVEL))?.level ?? 0;
  readonly halfwayXp = getXpForLevel(this.halfwayLevel);

  readonly realRows = rowsFor(1, LAST_REAL_LEVEL);
  readonly virtualRows = rowsFor(LAST_REAL_LEVEL + 1, MAX_VIRTUAL_LEVEL);
}
