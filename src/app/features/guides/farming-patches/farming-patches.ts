import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { formatXp, joinList } from '../../../core/content/format';
import { FarmingPatch, SkillAction } from '../../../core/models/osrs.models';
import { SkillSnapshotStore } from '../../../core/services/skill-snapshot.store';
import { AdSlot } from '../../../shared/components/ad-slot/ad-slot';
import { Breadcrumbs, Crumb } from '../../../shared/components/breadcrumbs/breadcrumbs';
import { environment } from '../../../../environments/environment';

interface PatchGroup {
  id: string;
  title: string;
  /** The patch type as the summary sentence names it ("fruit tree"). */
  kind: string;
  patches: FarmingPatch[];
}

/** The farming snapshot carries a display string for the growth time next to the raw one. */
type FarmingCrop = SkillAction & { growthTimeDisplay?: string };

@Component({
  selector: 'app-farming-patches',
  imports: [RouterLink, Breadcrumbs, AdSlot],
  templateUrl: './farming-patches.html',
  host: { class: 'container page' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FarmingPatches {
  /** AdSense slot for the single unit on this page (renders nothing until it is a numeric ID). */
  readonly adSlotId = environment.ads.guideSlotId;

  private readonly store = inject(SkillSnapshotStore);

  readonly crumbs: Crumb[] = [
    { label: 'Home', path: '/' },
    { label: 'Guides', path: '/guides' },
    { label: 'Farming patches', path: '/guides/farming-patches' },
  ];

  readonly snapshot = computed(() => this.store.get('farming'));
  readonly formatXp = formatXp;

  readonly groups = computed<PatchGroup[]>(() => {
    const p = this.snapshot()?.farmingPatches;
    if (!p) return [];
    return [
      { id: 'tree', title: 'Tree patches', kind: 'tree', patches: p.treePatches },
      {
        id: 'fruit-tree',
        title: 'Fruit tree patches',
        kind: 'fruit tree',
        patches: p.fruitTreePatches,
      },
      { id: 'herb', title: 'Herb patches', kind: 'herb', patches: p.herbPatches },
      { id: 'hardwood', title: 'Hardwood patches', kind: 'hardwood', patches: p.hardwoodPatches },
      { id: 'special', title: 'Special patches', kind: 'special', patches: p.specialPatches },
    ];
  });

  readonly totalLocations = computed(() =>
    this.groups().reduce((sum, g) => sum + g.patches.length, 0),
  );
  readonly questLocations = computed(() =>
    this.groups().reduce((sum, g) => sum + g.patches.filter((p) => !!p.questRequired).length, 0),
  );
  readonly quests = computed(() =>
    joinList(
      [
        ...new Set(
          this.groups().flatMap((g) => g.patches.map((p) => p.questRequired).filter(Boolean)),
        ),
      ].sort() as string[],
    ),
  );
  /** The locations per patch type: "7 tree, 7 fruit tree and 3 hardwood". Locations, not patches. */
  readonly groupSummary = computed(() =>
    joinList(this.groups().map((g) => `${g.patches.length} ${g.kind}`)),
  );
  /** The sum of the Patches column; a location can hold more than one patch. */
  readonly totalPatches = computed(() =>
    this.groups().reduce((sum, g) => sum + g.patches.reduce((n, p) => n + p.patchCount, 0), 0),
  );
  /** How many locations hold more than one patch. */
  readonly multiPatchCount = computed(() =>
    this.groups().reduce((sum, g) => sum + g.patches.filter((p) => p.patchCount > 1).length, 0),
  );

  readonly crops = computed<FarmingCrop[]>(() =>
    [...(this.snapshot()?.actions ?? [])].sort(
      (a, b) => a.category.localeCompare(b.category) || a.levelRequired - b.levelRequired,
    ),
  );
  readonly cropCategories = computed(() => new Set(this.crops().map((c) => c.category)).size);

  otherSkill(patch: FarmingPatch): string {
    return patch.otherSkillName ? `${patch.otherSkillLevel} ${patch.otherSkillName}` : '';
  }
}
