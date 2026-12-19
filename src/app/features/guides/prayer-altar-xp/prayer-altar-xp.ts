import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { formatNumber, formatXp, joinList } from '../../../core/content/format';
import { SkillSnapshotStore } from '../../../core/services/skill-snapshot.store';
import { AdSlot } from '../../../shared/components/ad-slot/ad-slot';
import { Breadcrumbs, Crumb } from '../../../shared/components/breadcrumbs/breadcrumbs';
import { environment } from '../../../../environments/environment';

/** The category the calculator never applies altar multipliers to (see `getEffectiveXp`). */
export const UNAFFECTED_CATEGORY = 'Ensouled Head';

export interface AltarRow {
  name: string;
  level: number;
  baseXp: number;
  /** XP per item at each multiplier column, in the same order as `multipliers`. */
  cells: string[];
}

export interface AltarGroup {
  category: string;
  rows: AltarRow[];
}

@Component({
  selector: 'app-prayer-altar-xp',
  imports: [RouterLink, Breadcrumbs, AdSlot],
  templateUrl: './prayer-altar-xp.html',
  host: { class: 'container page' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PrayerAltarXp {
  /** AdSense slot for the single unit on this page (renders nothing until it is a numeric ID). */
  readonly adSlotId = environment.ads.guideSlotId;

  private readonly store = inject(SkillSnapshotStore);

  readonly crumbs: Crumb[] = [
    { label: 'Home', path: '/' },
    { label: 'Guides', path: '/guides' },
    { label: 'Prayer altar XP', path: '/guides/prayer-altar-xp' },
  ];

  readonly snapshot = computed(() => this.store.get('prayer'));
  readonly formatNumber = formatNumber;

  readonly options = computed(() => this.snapshot()?.prayerBonuses ?? []);

  /** Distinct multipliers, ascending: each becomes one column. */
  readonly multipliers = computed(() =>
    [...new Set(this.options().map((o) => o.multiplier))].sort((a, b) => a - b),
  );

  /** Which named options use each multiplier column. */
  readonly multiplierLegend = computed(() =>
    this.multipliers().map((multiplier) => ({
      multiplier,
      names: joinList(
        this.options()
          .filter((o) => o.multiplier === multiplier)
          .map((o) => o.name),
      ),
    })),
  );

  readonly groups = computed<AltarGroup[]>(() => {
    const actions = this.snapshot()?.actions ?? [];
    const multipliers = this.multipliers();
    const categories = [...new Set(actions.map((a) => a.category))]
      .filter((c) => c !== UNAFFECTED_CATEGORY)
      .sort();
    return categories.map((category) => ({
      category,
      rows: actions
        .filter((a) => a.category === category)
        .sort((a, b) => a.levelRequired - b.levelRequired || a.name.localeCompare(b.name))
        .map((a) => ({
          name: a.name,
          level: a.levelRequired,
          baseXp: a.experience ?? 0,
          cells: multipliers.map((m) => formatXp((a.experience ?? 0) * m)),
        })),
    }));
  });

  readonly excludedCount = computed(
    () => (this.snapshot()?.actions ?? []).filter((a) => a.category === UNAFFECTED_CATEGORY).length,
  );
  readonly itemCount = computed(() => this.groups().reduce((sum, g) => sum + g.rows.length, 0));
  readonly formatXp = formatXp;
}
