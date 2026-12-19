import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { FarmingPatch } from '../../../../core/models/osrs.models';
import { ScrollHint } from '../../../../shared/directives/scroll-hint';
import { Icon } from '../../../../shared/components/icon/icon';
import { accessiblePatchCount, isPatchAccessible, totalPatchCount } from '../farming-utils';

/** One table of patch locations (herb, tree, ...) with whether the player can use each one. */
@Component({
  selector: 'app-patch-group-table',
  imports: [Icon, ScrollHint],
  templateUrl: './patch-group-table.html',
  styleUrl: './patch-group-table.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PatchGroupTable {
  readonly title = input.required<string>();
  readonly patches = input.required<readonly FarmingPatch[]>();
  readonly farmingLevel = input(1);
  readonly completedQuests = input<ReadonlySet<string>>(new Set());
  /** Adds a "Type" column (the special patches mix several patch types). */
  readonly showType = input(false);

  readonly accessible = computed(() =>
    accessiblePatchCount(this.patches(), this.farmingLevel(), this.completedQuests()),
  );

  /** All patches in the table, counting each location's `patchCount` (the header compares patches with patches). */
  readonly total = computed(() => totalPatchCount(this.patches()));

  canUse(patch: FarmingPatch): boolean {
    return isPatchAccessible(patch, this.farmingLevel(), this.completedQuests());
  }
}
