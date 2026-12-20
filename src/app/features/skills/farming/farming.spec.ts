import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { throwError } from 'rxjs';

import { Farming, PLAN_CROP_NAMES } from './farming';
import { loadSkillSnapshot } from '../../../core/data/skill-snapshot.loader';
import { parseGrowthHours } from './farming-utils';
import { GrandExchangeService } from '../../../core/services/grand-exchange.service';
import { QuestPanel } from '../../../shared/components/quest-panel/quest-panel';
import { SkillActionsTable } from '../../../shared/components/skill-actions-table/skill-actions-table';

describe('Farming', () => {
  let component: Farming;
  let fixture: ComponentFixture<Farming>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Farming],
    }).compileComponents();

    fixture = TestBed.createComponent(Farming);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  afterEach(() => vi.restoreAllMocks());

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('hands the methods table the skill name the shared "item is a product" rule keys on', () => {
    // The table's own spec shows the rule at work: farming's item ids are seeds and saplings, a cost.
    const table = fixture.debugElement.query(By.directive(SkillActionsTable));
    expect(table.componentInstance.skillName).toBe('Farming');
    expect(table.componentInstance.itemIsProduct).toBeUndefined();
  });

  it('starts the quest panel closed: quests gate patches inside the Farm Run section', () => {
    const panel = fixture.debugElement.query(By.directive(QuestPanel));
    expect(panel.componentInstance.startOpen()).toBe(false);
  });

  it('plans hardwood runs from the real growth time, including a day prefix', () => {
    // 3 days 13 h 20 min is 85.33 h: a run roughly every 3.6 days, not seven a day.
    const hours = parseGrowthHours('3.13:20:00');
    expect(component.getRunsPerDay('Hardwood', hours)).toBeCloseTo(24 / (85 + 1 / 3));
    expect(component.getRunsPerDay('Hardwood', hours)).toBeLessThan(1);
    expect(component.formatRunFreq(component.getRunsPerDay('Hardwood', hours))).toBe(
      'Every 3.6 days',
    );
    // A tree on an 8 h timer still allows two runs a day.
    expect(component.getRunsPerDay('Tree', parseGrowthHours('08:00:00'))).toBe(2);
  });

  it('shows no weeks line below one week, and a singular, weeks or months line above', () => {
    expect(component.longSpan(0.4)).toBeNull();
    expect(component.longSpan(6.9)).toBeNull();
    expect(component.longSpan(7)).toBe('~1 week');
    expect(component.longSpan(15)).toBe('~2 weeks');
    expect(component.longSpan(45)).toBe('~6 weeks · ~1.5 months');
  });

  /** Opens the Farm Run plan with an oak tree (priced sapling and payment) and, optionally, a herb. */
  function openPlan(withHerb = false): HTMLElement {
    fixture.componentRef.setInput('currentLevel', 50);
    fixture.componentRef.setInput('targetLevel', 60);
    fixture.componentRef.setInput('targetXp', 100000);
    component.patches.set({
      treePatches: [{ location: 'A', patchType: 'Tree', farmingLevelRequired: 1, patchCount: 1 }],
      fruitTreePatches: [],
      herbPatches: withHerb
        ? [{ location: 'B', patchType: 'Herb', farmingLevelRequired: 1, patchCount: 1 }]
        : [],
      hardwoodPatches: [],
      specialPatches: [],
    });
    component.farmingActions.set([
      ...(withHerb
        ? [
            {
              name: 'Guam',
              category: 'Herb',
              levelRequired: 9,
              plantXp: 11,
              harvestXp: 12.5,
              growthTime: '01:20:00',
              itemId: 5291,
            },
          ]
        : []),
      {
        name: 'Oak tree',
        category: 'Tree',
        levelRequired: 15,
        plantXp: 100,
        harvestXp: 50,
        growthTime: '12:00:00',
        saplingItemId: 5370,
        payment: 'Tomatoes',
        paymentItemId: 1982,
        paymentQuantity: 2,
      },
    ]);
    component.selectedTree = 'Oak tree';
    if (withHerb) component.selectedHerb = 'Guam';
    component.prices.set({ 5370: 1000, 1982: 100, 5291: 5 });
    component.onFarmRunToggle(true);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  it('shows the plan costs in the neutral text colour, not the colour used for profit', () => {
    const plan = openPlan().querySelector('.plan-table')!;
    const costs = [
      ...plan.querySelectorAll<HTMLElement>('tbody td.num > span, tfoot td.num strong > span'),
    ];
    // Sapling cost, payment cost, total cost and the grand total.
    expect(costs.length).toBe(4);
    for (const cost of costs) {
      expect(cost.textContent?.trim()).not.toBe('—');
      expect(cost.className).toBe('gp-white');
    }
    expect(plan.querySelector('.profit-positive, .profit-negative')).toBeNull();
  });

  it('says nothing about a missing planting cost when every entry has a sapling item', () => {
    const el = openPlan();
    expect(component.unpricedPlanting).toEqual([]);
    expect(el.textContent).not.toContain('Sapling Cost shows a dash');
    expect(el.textContent).not.toContain('No price was available');
  });

  const notes = (el: HTMLElement) =>
    [...el.querySelectorAll('.run-total > p.muted-text')].map((p) => p.textContent?.trim());

  it('says the total leaves out the planting cost of a category with no sapling item', () => {
    const el = openPlan(true);
    expect(component.unpricedPlanting).toEqual(['Herb']);
    expect(notes(el)).toEqual([
      'Sapling Cost shows a dash for Herb, so the total leaves out its planting cost: the data gives its entry no sapling item to price.',
    ]);
    // The herb row shows dashes for its costs, as the note says, and the total is the oak's alone.
    const rows = [...el.querySelectorAll('.plan-table tbody tr')];
    const herb = rows.find((r) => r.textContent?.includes('Guam'))!;
    expect(herb.querySelector('td.num:last-child')?.textContent?.trim()).toBe('—');
  });

  it('uses the plural wording when two categories have no sapling item', () => {
    const el = openPlan(true);
    component.patches.update((p) => ({
      ...p!,
      specialPatches: [
        { location: 'C', patchType: 'Crystal', farmingLevelRequired: 1, patchCount: 1 },
      ],
    }));
    component.farmingActions.update((a) => [
      ...a,
      {
        name: 'Crystal tree',
        category: 'Crystal',
        levelRequired: 25,
        plantXp: 10,
        harvestXp: 20,
        growthTime: '07:00:00',
      },
    ]);
    fixture.detectChanges();
    expect(component.unpricedPlanting).toEqual(['Herb', 'Crystal']);
    expect(notes(el)).toEqual([
      'Sapling Cost shows a dash for Herb and Crystal, so the total leaves out their planting cost: the data gives their entries no sapling item to price.',
    ]);
  });

  it('says nothing about missing prices while every priced item has one', () => {
    const el = openPlan();
    expect(component.unpricedItems).toEqual([]);
    expect(notes(el)).toEqual([]);
  });

  it('names a sapling item whose price did not load and says the total leaves it out', () => {
    const el = openPlan();
    component.prices.set({ 1982: 100 });
    fixture.detectChanges();
    expect(notes(el)).toEqual([
      'No price was available for Oak tree (sapling), so the total leaves it out.',
    ]);
  });

  it('names every priced item that is missing, payment items included', () => {
    const el = openPlan(true);
    component.prices.set({});
    fixture.detectChanges();
    expect(notes(el)).toEqual([
      'Sapling Cost shows a dash for Herb, so the total leaves out its planting cost: the data gives its entry no sapling item to price.',
      'No price was available for Oak tree (sapling) and Tomatoes (payment), so the total leaves them out.',
    ]);
  });

  it('lists every priced item and stops loading when the price request errors', () => {
    const el = openPlan(true);
    component.prices.set({});
    const request = vi
      .spyOn(GrandExchangeService.prototype, 'getPricesBatch')
      .mockReturnValue(throwError(() => new Error('down')));
    component.onSeedChanged();
    fixture.detectChanges();
    expect(request).toHaveBeenCalledTimes(1);
    expect(component.pricesLoading()).toBe(false);
    expect(notes(el)).toEqual([
      'Sapling Cost shows a dash for Herb, so the total leaves out its planting cost: the data gives its entry no sapling item to price.',
      'No price was available for Oak tree (sapling) and Tomatoes (payment), so the total leaves them out.',
    ]);
  });

  it('does not report missing prices while they are still loading', () => {
    openPlan();
    component.prices.set({});
    component.pricesLoading.set(true);
    expect(component.unpricedItemsNote).toBeNull();
  });

  describe('when no crop is available at the current level', () => {
    const crops = [
      { name: 'Guam', category: 'Herb', levelRequired: 9, plantXp: 11, harvestXp: 12.5 },
      { name: 'Oak tree', category: 'Tree', levelRequired: 15, plantXp: 100, harvestXp: 50 },
      { name: 'Potato', category: 'Allotment', levelRequired: 1, plantXp: 8, harvestXp: 9 },
    ];
    let actions: typeof crops = crops;
    beforeEach(() => (actions = crops));
    const open = (level: number) => {
      fixture.componentRef.setInput('currentLevel', level);
      fixture.componentRef.setInput('targetLevel', level + 1);
      fixture.componentRef.setInput('targetXp', 100000);
      component.farmingActions.set(actions);
      component.onFarmRunToggle(true);
      fixture.detectChanges();
      return fixture.nativeElement as HTMLElement;
    };

    it('says so in one line, with the lowest level a covered crop asks for', () => {
      const el = open(1);
      const note = component.noCropNote!;
      expect(note).toBe(
        'The plan covers herb, tree, fruit tree, hardwood, calquat, crystal, celastrus and redwood crops. None of them is listed at Farming level 1 or below; the lowest level listed for one of them is 9.',
      );
      expect(el.querySelector('.run-note')?.textContent?.trim()).toBe(note);
      expect(el.querySelector('.run-total')).toBeNull();
    });

    it('ignores a crop in a category the plan does not cover (an allotment at level 1)', () => {
      open(1);
      expect(component.noCropNote).toContain('is 9.');
    });

    it('takes the lowest level over a crop the data files as Special, matched by name', () => {
      actions = [
        ...crops,
        { name: 'Calquat tree', category: 'Special', levelRequired: 3, plantXp: 48, harvestXp: 12 },
        { name: 'Bush', category: 'Special', levelRequired: 2, plantXp: 1, harvestXp: 1 },
      ];
      open(1);
      expect(component.noCropNote).toContain('the lowest level listed for one of them is 3.');
    });

    it('is gone once a covered crop is available', () => {
      const el = open(9);
      expect(component.noCropNote).toBeNull();
      expect(el.querySelector('.run-note')).toBeNull();
    });

    it('says nothing before the crop data has loaded', () => {
      component.farmingActions.set([]);
      expect(component.noCropNote).toBeNull();
    });
  });

  it('selects each name-matched plan crop for its patch type, using the real snapshot names', async () => {
    const snapshot = (await loadSkillSnapshot('farming'))!;
    fixture.componentRef.setInput('currentLevel', 99);
    component.farmingActions.set(snapshot.actions);
    const entries = Object.entries(PLAN_CROP_NAMES);
    expect(entries.length).toBeGreaterThan(0);
    for (const [patchType, name] of entries) {
      expect(snapshot.actions.some((a) => a.name === name)).toBe(true);
      expect(component.getSelectedAction(patchType)?.name).toBe(name);
    }
    fixture.componentRef.setInput('currentLevel', 1);
    for (const [patchType] of entries) {
      expect(component.getSelectedAction(patchType)).toBeNull();
    }
  });

  it('keeps the Farm Run panel while the target XP lies inside the current level', () => {
    const el = openPlan();
    fixture.componentRef.setInput('currentLevel', 50);
    fixture.componentRef.setInput('currentXp', 90000);
    fixture.componentRef.setInput('targetLevel', 50);
    fixture.componentRef.setInput('targetXp', 100000);
    fixture.detectChanges();
    expect(el.querySelector('.panel--run')).not.toBeNull();
    const summary = el.querySelector('.timeline-summary')?.textContent?.replace(/\s+/g, ' ');
    expect(summary).toContain('Days to 100,000 XP:');
    expect(summary).not.toContain('Days to level');
  });

  it('drops the Farm Run panel when the target XP is not above the current XP', () => {
    const el = openPlan();
    fixture.componentRef.setInput('currentXp', 100000);
    fixture.detectChanges();
    expect(el.querySelector('.panel--run')).toBeNull();
  });

  it('labels the Daily training plan scroller as a focusable, named region', () => {
    const scroller = openPlan().querySelector('.plan-table')!.closest('.table-scroll')!;
    expect(scroller.getAttribute('role')).toBe('region');
    expect(scroller.getAttribute('tabindex')).toBe('0');
    expect(scroller.getAttribute('aria-label')).toBe('Daily training plan');
  });
});
