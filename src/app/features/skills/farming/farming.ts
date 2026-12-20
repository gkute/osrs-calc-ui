import {
  Component,
  Input,
  OnInit,
  OnChanges,
  SimpleChanges,
  inject,
  signal,
  ChangeDetectionStrategy,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Icon } from '../../../shared/components/icon/icon';
import { QuestPanel } from '../../../shared/components/quest-panel/quest-panel';
import { ScrollHint } from '../../../shared/directives/scroll-hint';
import { PatchGroupTable } from './patch-group-table/patch-group-table';
import { accessiblePatchCount, parseGrowthHours } from './farming-utils';
import { DecimalPipe } from '@angular/common';
import { SkillActionsTable } from '../../../shared/components/skill-actions-table/skill-actions-table';
import { SkillDataService } from '../../../core/services/skill-data.service';
import { PlayerStateService } from '../../../core/services/player-state.service';
import { GrandExchangeService } from '../../../core/services/grand-exchange.service';
import { joinList } from '../../../core/content/format';
import { FarmingPatch, FarmingPatches, SkillAction } from '../../../core/models/osrs.models';

interface RunPlanEntry {
  category: string;
  seedName: string;
  accessiblePatches: number;
  xpPerRun: number;
  runsPerDay: number;
  xpPerDay: number;
  saplingItemId?: number;
  paymentItemId?: number;
  paymentItem?: string;
  paymentPerPatch: number;
  saplingPrice: number;
  paymentPrice: number;
}

const RUN_CATEGORIES: { key: string; hasDropdown: boolean }[] = [
  { key: 'Herb', hasDropdown: true },
  { key: 'Tree', hasDropdown: true },
  { key: 'Fruit Tree', hasDropdown: true },
  { key: 'Hardwood', hasDropdown: true },
  { key: 'Calquat', hasDropdown: false },
  { key: 'Crystal', hasDropdown: false },
  { key: 'Celastrus', hasDropdown: false },
  { key: 'Redwood', hasDropdown: false },
];

/** The plan categories whose crop is one named entry rather than a category of the data. */
export const PLAN_CROP_NAMES: Record<string, string | undefined> = {
  Calquat: 'Calquat tree',
  Celastrus: 'Celastrus tree',
  Redwood: 'Redwood tree',
};

@Component({
  selector: 'app-farming',
  imports: [
    SkillActionsTable,
    FormsModule,
    DecimalPipe,
    Icon,
    QuestPanel,
    PatchGroupTable,
    ScrollHint,
  ],
  templateUrl: './farming.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './farming.scss',
})
export class Farming implements OnInit, OnChanges {
  @Input() currentLevel = 1;
  @Input() currentXp = 0;
  @Input() targetLevel = 2;
  @Input() targetXp = 0;

  private readonly skillDataService = inject(SkillDataService);
  private readonly geService = inject(GrandExchangeService);
  readonly playerState = inject(PlayerStateService);

  patches = signal<FarmingPatches | null>(null);
  quests = signal<string[]>([]);
  farmingActions = signal<SkillAction[]>([]);
  prices = signal<Record<number, number>>({});
  pricesLoading = signal(false);

  showFarmRun = false;

  selectedHerb = '';
  selectedTree = '';
  selectedFruitTree = '';
  selectedHardwood = '';

  readonly runCategories = RUN_CATEGORIES;

  ngOnInit(): void {
    this.skillDataService.getFarmingPatches().subscribe({
      next: (p) => this.patches.set(p),
      error: () => {},
    });
    this.skillDataService.getSkillQuests('farming').subscribe({
      next: (q) => this.quests.set(q),
      error: () => {},
    });
    this.skillDataService.getActions('farming').subscribe({
      next: (a) => {
        this.farmingActions.set(a);
        this.setDefaultSelections();
      },
      error: () => {},
    });
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['currentLevel'] && this.farmingActions().length > 0) {
      this.setDefaultSelections();
    }
  }

  private setDefaultSelections(): void {
    const getBest = (cat: string) => {
      const avail = this.farmingActions().filter(
        (a) => a.category === cat && a.levelRequired <= this.currentLevel,
      );
      avail.sort((a, b) => b.levelRequired - a.levelRequired);
      return avail[0]?.name ?? '';
    };
    this.selectedHerb = getBest('Herb');
    this.selectedTree = getBest('Tree');
    this.selectedFruitTree = getBest('Fruit Tree');
    this.selectedHardwood = getBest('Hardwood');
  }

  getAvailableActions(category: string): SkillAction[] {
    return this.farmingActions()
      .filter((a) => a.category === category && a.levelRequired <= this.currentLevel)
      .sort((a, b) => b.levelRequired - a.levelRequired);
  }

  getSelectedAction(patchType: string): SkillAction | null {
    const actions = this.farmingActions();
    switch (patchType) {
      case 'Herb':
        return actions.find((a) => a.name === this.selectedHerb) ?? null;
      case 'Tree':
        return actions.find((a) => a.name === this.selectedTree) ?? null;
      case 'Fruit Tree':
        return actions.find((a) => a.name === this.selectedFruitTree) ?? null;
      case 'Hardwood':
        return actions.find((a) => a.name === this.selectedHardwood) ?? null;
      case 'Calquat':
        return this.findPlanCrop(actions, PLAN_CROP_NAMES[patchType]);
      case 'Crystal':
        return (
          actions
            .filter((a) => a.category === 'Crystal' && a.levelRequired <= this.currentLevel)
            .sort((a, b) => b.levelRequired - a.levelRequired)[0] ?? null
        );
      case 'Celastrus':
      case 'Redwood':
        return this.findPlanCrop(actions, PLAN_CROP_NAMES[patchType]);
      default:
        return null;
    }
  }

  private findPlanCrop(actions: SkillAction[], name: string | undefined): SkillAction | null {
    if (!name) return null;
    return actions.find((a) => a.name === name && a.levelRequired <= this.currentLevel) ?? null;
  }

  getAccessiblePatchCount(patchType: string): number {
    const p = this.patches();
    if (!p) return 0;
    switch (patchType) {
      case 'Herb':
        return this.countAccessible(p.herbPatches);
      case 'Tree':
        return this.countAccessible(p.treePatches);
      case 'Fruit Tree':
        return this.countAccessible(p.fruitTreePatches);
      case 'Hardwood':
        return this.countAccessible(p.hardwoodPatches);
      default:
        return p.specialPatches
          .filter((sp) => sp.patchType === patchType)
          .reduce((sum, sp) => sum + this.countAccessible([sp]), 0);
    }
  }

  /** Accessible patches among `patches` for the current level and ticked quests. */
  private countAccessible(patches: readonly FarmingPatch[]): number {
    return accessiblePatchCount(patches, this.currentLevel, this.playerState.completedQuests());
  }

  getRunsPerDay(patchType: string, growthHours: number): number {
    switch (patchType) {
      case 'Herb':
        return 2;
      case 'Tree':
        return growthHours > 0 ? Math.min(2, Math.floor(24 / growthHours)) : 0;
      case 'Fruit Tree':
        return 1;
      case 'Hardwood':
        return growthHours > 0 ? 24 / growthHours : 0;
      case 'Calquat':
        return 1;
      case 'Crystal':
        return 1;
      case 'Celastrus':
        return 1;
      case 'Redwood':
        return growthHours > 0 ? 24 / growthHours : 0;
      default:
        return growthHours > 0 ? Math.min(2, Math.floor(24 / growthHours)) : 0;
    }
  }

  get runPlanEntries(): RunPlanEntry[] {
    const p = this.prices();
    const entries: RunPlanEntry[] = [];
    for (const cat of RUN_CATEGORIES) {
      const accessible = this.getAccessiblePatchCount(cat.key);
      if (accessible === 0) continue;
      const action = this.getSelectedAction(cat.key);
      if (!action) continue;
      const xpPerPatch = (action.plantXp ?? 0) + (action.harvestXp ?? 0);
      if (xpPerPatch <= 0) continue;
      const growthHours = parseGrowthHours(action.growthTime);
      const runsPerDay = this.getRunsPerDay(cat.key, growthHours);
      entries.push({
        category: cat.key,
        seedName: action.name,
        accessiblePatches: accessible,
        xpPerRun: xpPerPatch * accessible,
        runsPerDay,
        xpPerDay: xpPerPatch * accessible * runsPerDay,
        saplingItemId: action.saplingItemId,
        paymentItemId: action.paymentItemId,
        paymentItem: action.payment,
        paymentPerPatch: action.paymentQuantity ?? 0,
        saplingPrice: action.saplingItemId ? (p[action.saplingItemId] ?? 0) : 0,
        paymentPrice: action.paymentItemId ? (p[action.paymentItemId] ?? 0) : 0,
      });
    }
    return entries;
  }

  /**
   * The categories in the plan whose entry has no `saplingItemId` in the data, so there is no sapling
   * item to price and the grand total leaves their planting cost out.
   */
  get unpricedPlanting(): string[] {
    return this.runPlanEntries.filter((e) => e.saplingItemId == null).map((e) => e.category);
  }

  /**
   * The line shown in place of the plan when no crop it covers is available at the current level, or
   * null. The lowest level a covered crop asks for is named so the visitor knows what to aim at.
   */
  get noCropNote(): string | null {
    // The crops the plan can pick, matched the way `getSelectedAction` matches them: by category for
    // herb, tree, fruit tree, hardwood and crystal, by name for the three the data files as Special.
    const covered = this.farmingActions().filter((a) =>
      RUN_CATEGORIES.some((cat) => {
        const name = PLAN_CROP_NAMES[cat.key];
        return name ? a.name === name : a.category === cat.key;
      }),
    );
    if (covered.length === 0 || covered.some((a) => a.levelRequired <= this.currentLevel))
      return null;
    const lowest = Math.min(...covered.map((a) => a.levelRequired));
    const kinds = joinList(RUN_CATEGORIES.map((cat) => cat.key.toLowerCase()));
    return `The plan covers ${kinds} crops. None of them is listed at Farming level ${this.currentLevel} or below; the lowest level listed for one of them is ${lowest}.`;
  }

  get totalDailyXp(): number {
    return this.runPlanEntries.reduce((sum, e) => sum + e.xpPerDay, 0);
  }

  get daysToTarget(): number {
    const xpNeeded = Math.max(0, this.targetXp - this.currentXp);
    return this.totalDailyXp > 0 ? xpNeeded / this.totalDailyXp : 0;
  }

  totalRunsNeeded(entry: RunPlanEntry): number {
    return Math.ceil(this.daysToTarget * entry.runsPerDay);
  }

  totalSeedsNeeded(entry: RunPlanEntry): number {
    return this.totalRunsNeeded(entry) * entry.accessiblePatches;
  }

  totalPaymentNeeded(entry: RunPlanEntry): number {
    return entry.paymentItem ? this.totalSeedsNeeded(entry) * entry.paymentPerPatch : 0;
  }

  totalSaplingCost(entry: RunPlanEntry): number {
    return this.totalSeedsNeeded(entry) * entry.saplingPrice;
  }

  totalPaymentCost(entry: RunPlanEntry): number {
    return this.totalPaymentNeeded(entry) * entry.paymentPrice;
  }

  totalCost(entry: RunPlanEntry): number {
    return this.totalSaplingCost(entry) + this.totalPaymentCost(entry);
  }

  get grandTotal(): number {
    return this.runPlanEntries.reduce((sum, e) => sum + this.totalCost(e), 0);
  }

  /** The line under the plan about categories whose planting cost is not in the total, or null. */
  get unpricedPlantingNote(): string | null {
    const categories = this.unpricedPlanting;
    if (categories.length === 0) return null;
    const one = categories.length === 1;
    return `Sapling Cost shows a dash for ${joinList(categories)}, so the total leaves out ${one ? 'its' : 'their'} planting cost: the data gives ${one ? 'its entry' : 'their entries'} no sapling item to price.`;
  }

  /**
   * The sapling and payment items of the plan that have an id but no price (the request failed or the
   * item is missing from the reply); their cells show a dash and the grand total leaves them out. Empty
   * while the prices are still loading.
   */
  get unpricedItems(): string[] {
    if (this.pricesLoading()) return [];
    const p = this.prices();
    const items: string[] = [];
    for (const e of this.runPlanEntries) {
      if (e.saplingItemId != null && p[e.saplingItemId] == null)
        items.push(`${e.seedName} (sapling)`);
      if (e.paymentItem && e.paymentItemId != null && p[e.paymentItemId] == null)
        items.push(`${e.paymentItem} (payment)`);
    }
    return [...new Set(items)];
  }

  /** The line under the plan about priced items whose price did not load, or null. */
  get unpricedItemsNote(): string | null {
    const items = this.unpricedItems;
    if (items.length === 0) return null;
    return `No price was available for ${joinList(items)}, so the total leaves ${items.length === 1 ? 'it' : 'them'} out.`;
  }

  paymentDisplay(entry: RunPlanEntry): string {
    return entry.paymentItem ? `${entry.paymentPerPatch}x ${entry.paymentItem}` : '—';
  }

  formatRunFreq(runsPerDay: number): string {
    if (runsPerDay >= 2) return `${runsPerDay.toFixed(0)}× daily`;
    if (runsPerDay >= 1) return '1× daily';
    if (runsPerDay > 0) return `Every ${(1 / runsPerDay).toFixed(1)} days`;
    return '—';
  }

  /**
   * The weeks (and from 30 days, months) line under the days figure, or null below one week, where
   * "~0 weeks" would say nothing the days figure does not.
   */
  longSpan(days: number): string | null {
    if (days < 7) return null;
    const weeks = Math.round(days / 7);
    const weeksText = `~${weeks} ${weeks === 1 ? 'week' : 'weeks'}`;
    return days >= 30 ? `${weeksText} · ~${(days / 30).toFixed(1)} months` : weeksText;
  }

  formatGp(value: number): string {
    if (value === 0) return '—';
    const abs = Math.abs(value);
    if (abs >= 1_000_000) return `${(value / 1_000_000).toFixed(2)}M`;
    if (abs >= 1_000) return `${(value / 1_000).toFixed(1)}K`;
    return value.toLocaleString();
  }

  onSeedChanged(): void {
    this.loadFarmRunPrices();
  }

  /** Follows the native <details> toggle; prices are loaded the first time the panel opens. */
  onFarmRunToggle(open: boolean): void {
    this.showFarmRun = open;
    if (open && Object.keys(this.prices()).length === 0) {
      this.loadFarmRunPrices();
    }
  }

  private loadFarmRunPrices(): void {
    const itemIds = new Set<number>();
    for (const cat of RUN_CATEGORIES) {
      const action = this.getSelectedAction(cat.key);
      if (action?.saplingItemId) itemIds.add(action.saplingItemId);
      if (action?.paymentItemId) itemIds.add(action.paymentItemId);
    }
    if (itemIds.size === 0) return;
    this.pricesLoading.set(true);
    this.geService.getPricesBatch(Array.from(itemIds)).subscribe({
      next: (p) => {
        this.prices.set(p);
        this.pricesLoading.set(false);
      },
      error: () => this.pricesLoading.set(false),
    });
  }
}
