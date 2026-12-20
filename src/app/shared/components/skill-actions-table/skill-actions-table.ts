import {
  Component,
  Input,
  OnChanges,
  SimpleChanges,
  inject,
  signal,
  ChangeDetectionStrategy,
} from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { SkillDataService } from '../../../core/services/skill-data.service';
import { GrandExchangeService } from '../../../core/services/grand-exchange.service';
import { ImageService } from '../../../core/services/image.service';
import { SkillAction } from '../../../core/models/osrs.models';
import { hasXpFigure, xpOf } from '../../../core/xp/action-xp';
import { priceAfterTax } from '../../../core/pricing/ge-tax';
import { outputItemId } from '../../../core/pricing/output-item';
import { ScrollHint } from '../../directives/scroll-hint';
import { Icon, IconName } from '../icon/icon';

export type SortCol =
  | 'name'
  | 'category'
  | 'levelRequired'
  | 'experience'
  | 'members'
  | 'matCost'
  | 'output'
  | 'profit'
  | 'gpPerXp'
  | 'notes'
  | 'actionsNeeded'
  | 'total';

/** The one collator the string sorts use, so the order does not depend on the visitor's locale. */
const TEXT_ORDER = new Intl.Collator('en');

@Component({
  selector: 'app-skill-actions-table',
  imports: [DecimalPipe, Icon, ScrollHint],
  templateUrl: './skill-actions-table.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './skill-actions-table.scss',
})
export class SkillActionsTable implements OnChanges {
  @Input() skillName = '';
  /** A sentence under the table's intro that explains how this skill's XP figure is read; omitted when empty. */
  @Input() xpNote = '';
  @Input() currentLevel = 1;
  @Input() currentXp = 0;
  @Input() targetLevel = 2;
  @Input() targetXp = 0;
  @Input() xpBonusMultiplier = 1.0;
  @Input() goldsmiithGauntlets = false;
  @Input() completedQuests: Set<string> = new Set();

  private readonly skillDataService = inject(SkillDataService);
  private readonly geService = inject(GrandExchangeService);
  private readonly imageService = inject(ImageService);
  /** Counts the icon batches started; only the latest one may mark the icons as settled. */
  private imageBatch = 0;

  actions = signal<SkillAction[]>([]);
  prices = signal<Record<number, number>>({});
  itemImages = signal<Map<number, string>>(new Map());
  /** True once the latest icon batch has finished (loaded or failed); until then a row's icon slot shows a placeholder box. */
  imagesSettled = signal(false);
  loading = signal(false);
  pricesLoading = signal(false);
  pricesFailed = signal(false);
  selectedCategory = signal('');
  nameFilter = signal('');
  sortCol = signal<SortCol>('levelRequired');
  sortAsc = signal(true);
  showMaterials = signal(true);
  showOutput = signal(true);
  showProfit = signal(true);

  get categories(): string[] {
    const cats = new Set(
      this.actions()
        .map((a) => a.category)
        .filter(Boolean),
    );
    return Array.from(cats).sort();
  }

  /** True when any method has an item to show an icon for; every row then reserves the icon slot. */
  get hasItemIcons(): boolean {
    return this.actions().some((a) => a.itemId != null || a.outputItemId != null);
  }

  /** True when the row has an item whose icon may load; a row without one, or whose icon never loaded, gets an empty spacer, not a box. */
  hasItem(action: SkillAction): boolean {
    return action.itemId != null || action.outputItemId != null;
  }

  /** The intro sentence about dimmed rows; it mentions the lock only where a method needs a quest. */
  get levelHint(): string {
    return this.actions().some((a) => !!a.questRequirement)
      ? 'Methods above your level are dimmed, and methods that need a quest you have not ticked are marked with a lock.'
      : 'Methods above your level are dimmed.';
  }

  /** True when any method has a note; a table with none leaves the Notes column out (it would be all dashes). */
  get hasNotes(): boolean {
    return this.actions().some((a) => !!a.notes);
  }

  get hasIngredients(): boolean {
    return this.actions().some((a) => (a.ingredients ?? []).length > 0);
  }

  /** True when any method states whether it is members-only; a table with none leaves the Members column out. */
  get hasMembers(): boolean {
    return this.actions().some((a) => a.members != null);
  }

  /** The item a method produces, by the one shared rule (see `core/pricing/output-item.ts`). */
  outputIdOf(action: SkillAction): number | undefined {
    return outputItemId(this.skillName, action);
  }

  /** True when any method has an output item to price; without one there is no Output or Profit column. */
  get hasOutput(): boolean {
    return this.actions().some((a) => this.outputIdOf(a) != null);
  }

  get hasProfit(): boolean {
    return this.hasIngredients && this.hasOutput;
  }

  get hasGpData(): boolean {
    return this.hasIngredients || this.hasOutput;
  }

  /** The number of columns currently shown; a message row spans all of them. */
  get columnCount(): number {
    return (
      5 +
      (this.hasMembers ? 1 : 0) +
      (this.hasIngredients && this.showMaterials() ? 2 : 0) +
      (this.hasOutput && this.showOutput() ? 1 : 0) +
      (this.hasProfit && this.showProfit() ? 1 : 0) +
      (this.hasGpData ? 2 : 0) +
      (this.hasNotes ? 1 : 0)
    );
  }

  get filteredActions(): SkillAction[] {
    let acts = this.actions();
    const cat = this.selectedCategory();
    if (cat) acts = acts.filter((a) => a.category === cat);
    const needle = this.nameFilter().trim().toLowerCase();
    if (needle) acts = acts.filter((a) => a.name.toLowerCase().includes(needle));

    const col = this.sortCol();
    const asc = this.sortAsc();

    return [...acts].sort((a, b) => {
      const valA = this.sortValue(a, col);
      const valB = this.sortValue(b, col);
      // A missing value (shown as a dash) stays at the end in either direction.
      if (valA == null || valB == null) return valA == null ? (valB == null ? 0 : 1) : -1;
      if (typeof valA === 'string') {
        return asc
          ? TEXT_ORDER.compare(valA, valB as string)
          : TEXT_ORDER.compare(valB as string, valA);
      }
      return asc ? valA - (valB as number) : (valB as number) - valA;
    });
  }

  /** What a column sorts by for one row; null when the row has no value there. */
  private sortValue(action: SkillAction, col: SortCol): number | string | null {
    switch (col) {
      case 'name':
        return action.name;
      case 'category':
        return action.category || null;
      case 'experience':
        return hasXpFigure(action) ? xpOf(action) : null;
      case 'members':
        return action.members == null ? null : action.members ? 1 : 0;
      case 'notes':
        return action.notes || null;
      case 'matCost':
        return this.getMatCost(action);
      case 'output':
        return this.getOutputPrice(action);
      case 'profit':
        return this.getProfit(action);
      case 'gpPerXp':
        return this.getGpPerXp(action);
      case 'total':
        return this.getTotal(action);
      case 'actionsNeeded':
        // Methods with no XP have no count.
        return this.getActionsNeeded(action);
      default:
        return action.levelRequired;
    }
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['skillName'] && this.skillName) {
      this.loadActions();
    }
  }

  sortBy(col: SortCol): void {
    if (this.sortCol() === col) {
      this.sortAsc.update((v) => !v);
    } else {
      this.sortCol.set(col);
      this.sortAsc.set(true);
    }
  }

  /** The icon for a sortable column heading: a neutral one until the column is the sorted one. */
  sortIcon(col: SortCol): IconName {
    if (this.sortCol() !== col) return 'sort';
    return this.sortAsc() ? 'arrow-up' : 'arrow-down';
  }

  /** `aria-sort` for a column heading; only the sorted column carries it. */
  ariaSort(col: SortCol): 'ascending' | 'descending' | null {
    if (this.sortCol() !== col) return null;
    return this.sortAsc() ? 'ascending' : 'descending';
  }

  clearFilters(): void {
    this.nameFilter.set('');
    this.selectedCategory.set('');
  }

  getEffectiveXp(action: SkillAction): number {
    const base = xpOf(action);
    if (this.goldsmiithGauntlets && action.name === 'Gold bar') return 56.2;
    // Ensouled Heads are not affected by altar bonuses
    if (action.category === 'Ensouled Head') return base;
    return base * this.xpBonusMultiplier;
  }

  /** The XP column's base figure, or null when the data has none (shown as a dash). */
  baseXp(action: SkillAction): number | null {
    return hasXpFigure(action) ? xpOf(action) : null;
  }

  getActionsNeeded(action: SkillAction): number | null {
    const xpNeeded = Math.max(0, this.targetXp - this.currentXp);
    const xp = this.getEffectiveXp(action);
    if (xp <= 0) return null;
    return Math.ceil(xpNeeded / xp);
  }

  getMatCost(action: SkillAction): number | null {
    const ingredients = action.ingredients ?? [];
    if (ingredients.length === 0) return null;
    let total = 0;
    const p = this.prices();
    for (const ing of ingredients) {
      // An ingredient with no item id or no price makes the cost unknown, never free.
      if (ing.itemId == null || p[ing.itemId] == null) return null;
      total += p[ing.itemId] * ing.quantity;
    }
    return total;
  }

  getOutputPrice(action: SkillAction): number | null {
    const outId = this.outputIdOf(action);
    if (outId == null) return null;
    const p = this.prices();
    if (p[outId] == null) return null;
    return priceAfterTax(p[outId]);
  }

  getProfit(action: SkillAction): number | null {
    const mat = this.getMatCost(action);
    const out = this.getOutputPrice(action);
    if (mat == null || out == null) return null;
    return out - mat;
  }

  getGpPerXp(action: SkillAction): number | null {
    const xp = this.getEffectiveXp(action);
    if (xp <= 0) return null;
    const value = this.valuePerAction(action);
    return value == null ? null : value / xp;
  }

  getTotal(action: SkillAction): number | null {
    const actions = this.getActionsNeeded(action);
    const value = this.valuePerAction(action);
    if (actions == null || value == null) return null;
    return value * actions;
  }

  /** The gp one action gains (positive) or costs (negative); null when the prices are not known. */
  private valuePerAction(action: SkillAction): number | null {
    const profit = this.getProfit(action);
    if (profit != null) return profit;
    // Only outputs (no ingredients) → net income, positive/green
    const out = this.getOutputPrice(action);
    if (out != null && (action.ingredients ?? []).length === 0) return out;
    // Only mats (no output) → cost, negative/red
    const mat = this.getMatCost(action);
    if (mat != null && this.outputIdOf(action) == null) return -mat;
    return null;
  }

  formatCompact(value: number): string {
    const abs = Math.abs(value);
    let formatted: string;
    if (abs >= 1_000_000_000) {
      formatted = (value / 1_000_000_000).toFixed(2).replace(/\.?0+$/, '') + 'B';
    } else if (abs >= 1_000_000) {
      formatted = (value / 1_000_000).toFixed(2).replace(/\.?0+$/, '') + 'M';
    } else if (abs >= 1_000) {
      formatted = (value / 1_000).toFixed(1).replace(/\.?0+$/, '') + 'k';
    } else {
      formatted = value.toFixed(0);
    }
    return value >= 0 ? `+${formatted}` : formatted;
  }

  isQuestLocked(action: SkillAction): boolean {
    return !!action.questRequirement && !this.completedQuests.has(action.questRequirement);
  }

  profitClass(profit: number | null): string {
    if (profit == null) return '';
    return profit >= 0 ? 'profit-positive' : 'profit-negative';
  }

  /** GP/XP with one decimal and an explicit sign for a gain. */
  formatGpPerXp(value: number): string {
    const formatted = value.toLocaleString('en-US', {
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
    });
    return value >= 0 ? `+${formatted}` : formatted;
  }

  formatProfit(profit: number): string {
    if (profit >= 0) return `+${profit.toLocaleString()}`;
    return profit.toLocaleString();
  }

  getItemImageUri(itemId: number | undefined): string | null {
    if (itemId == null) return null;
    return this.itemImages().get(itemId) ?? null;
  }

  private loadActions(): void {
    this.loading.set(true);
    this.skillDataService.getActions(this.skillName).subscribe({
      next: (actions) => {
        this.actions.set(actions);
        this.loading.set(false);
        this.loadPrices(actions);
        this.loadImages(actions);
      },
      error: () => this.loading.set(false),
    });
  }

  private loadPrices(actions: SkillAction[]): void {
    const ids = this.collectItemIds(actions, true);
    this.pricesFailed.set(false);
    if (ids.length === 0) return;
    this.pricesLoading.set(true);
    this.geService.getPricesBatch(ids).subscribe({
      next: (p) => {
        this.prices.set(p);
        this.pricesFailed.set(false);
        this.pricesLoading.set(false);
      },
      error: () => {
        this.pricesFailed.set(true);
        this.pricesLoading.set(false);
      },
    });
  }

  private loadImages(actions: SkillAction[]): void {
    const ids = this.collectItemIds(actions).filter((id) => !this.itemImages().has(id));
    if (ids.length === 0) return;
    const batch = ++this.imageBatch;
    this.imagesSettled.set(false);
    const settle = () => {
      if (batch === this.imageBatch) this.imagesSettled.set(true);
    };
    this.imageService
      .getItemImagesBatch(ids)
      .then((imageMap) => {
        if (imageMap.size > 0) {
          this.itemImages.update((current) => {
            const updated = new Map(current);
            for (const [id, uri] of imageMap) updated.set(id, uri);
            return updated;
          });
        }
        settle();
      })
      .catch(settle);
  }

  /** The item ids to request: for prices (`pricedOnly`) the output item and the ingredients, for icons every item id the row carries. */
  private collectItemIds(actions: SkillAction[], pricedOnly = false): number[] {
    const ids = new Set<number>();
    for (const a of actions) {
      if (pricedOnly) {
        const out = this.outputIdOf(a);
        if (out != null) ids.add(out);
      } else {
        if (a.itemId != null) ids.add(a.itemId);
        if (a.outputItemId != null) ids.add(a.outputItemId);
      }
      for (const ing of a.ingredients ?? []) {
        if (ing.itemId != null) ids.add(ing.itemId);
      }
    }
    return Array.from(ids);
  }
}
