import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient, withXhr } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ImageService } from '../../../core/services/image.service';
import { SkillSnapshotStore } from '../../../core/services/skill-snapshot.store';
import { SkillAction } from '../../../core/models/osrs.models';
import { priceAfterTax } from '../../../core/pricing/ge-tax';
import { SkillActionsTable, SortCol } from './skill-actions-table';

function renderFixture(
  actions: SkillAction[],
  inputs: Record<string, unknown> = {},
  skill = 'testskill',
): ComponentFixture<SkillActionsTable> {
  TestBed.configureTestingModule({
    providers: [provideHttpClient(withXhr()), provideHttpClientTesting()],
  });
  TestBed.inject(SkillSnapshotStore).set({ skill, actions, quests: [], outfit: null });
  const fixture = TestBed.createComponent(SkillActionsTable);
  fixture.componentRef.setInput('skillName', skill);
  for (const [name, value] of Object.entries(inputs)) fixture.componentRef.setInput(name, value);
  fixture.detectChanges();
  return fixture;
}

function render(actions: SkillAction[], skill = 'testskill'): HTMLElement {
  return renderFixture(actions, {}, skill).nativeElement as HTMLElement;
}

/** The text of the "Members" cell (the 5th <td>: the method name is a row header) of each body row. */
const membersCells = (el: HTMLElement) =>
  [...el.querySelectorAll('tbody tr')].map((row) =>
    row.querySelectorAll('td')[4]?.textContent?.trim(),
  );

describe('SkillActionsTable members column', () => {
  it('shows Yes and No when the data has a members flag', () => {
    const el = render([
      { name: 'Free', category: 'A', levelRequired: 1, experience: 5, members: false },
      { name: 'Paid', category: 'A', levelRequired: 2, experience: 6, members: true },
    ]);
    expect(membersCells(el)).toEqual(['No', 'Yes']);
  });

  it('shows a dash, not "No", for a method with no members flag when others have one', () => {
    const el = render([
      { name: 'Unknown one', category: 'A', levelRequired: 1, experience: 5 },
      { name: 'Free', category: 'A', levelRequired: 2, experience: 6, members: false },
    ]);
    expect(membersCells(el)).toEqual(['—', 'No']);
  });

  it('leaves the Members column out when no method in the data has a flag', () => {
    const el = render([
      { name: 'Unknown one', category: 'A', levelRequired: 1, experience: 5 },
      { name: 'Unknown two', category: 'A', levelRequired: 2, experience: 6 },
    ]);
    const headings = [...el.querySelectorAll('thead th')].map((th) => th.textContent?.trim());
    expect(headings.some((h) => h?.startsWith('Members'))).toBe(false);
    // Method, XP, Actions needed, Category and Lvl req cells only.
    expect(el.querySelectorAll('tbody tr')[0].querySelectorAll('td').length).toBe(4);
  });
});

/** The method names in table order. */
const namesOf = (el: HTMLElement) =>
  [...el.querySelectorAll('tbody tr th[scope="row"] .method-name__line > span:last-child')].map(
    (n) => n.textContent?.trim(),
  );
const headerButton = (el: HTMLElement, label: string) =>
  [...el.querySelectorAll<HTMLButtonElement>('thead th button')].find((b) =>
    b.textContent?.trim().startsWith(label),
  )!;

describe('SkillActionsTable sorting', () => {
  const actions: SkillAction[] = [
    { name: 'Slow', category: 'A', levelRequired: 1, experience: 10 },
    { name: 'Fast', category: 'A', levelRequired: 20, experience: 100 },
    { name: 'None', category: 'A', levelRequired: 5, experience: 0 },
    { name: 'Mid', category: 'A', levelRequired: 10, experience: 50 },
  ];

  it('sorts by Actions Needed, which used to fall back to the level order', () => {
    const fixture = renderFixture(actions, { currentXp: 0, targetXp: 1000 });
    const el = fixture.nativeElement as HTMLElement;
    // By level to begin with.
    expect(namesOf(el)).toEqual(['Slow', 'None', 'Mid', 'Fast']);

    headerButton(el, 'Actions needed').click();
    fixture.detectChanges();
    // Fewest actions first; the method with no XP has no count and stays last.
    expect(namesOf(el)).toEqual(['Fast', 'Mid', 'Slow', 'None']);

    headerButton(el, 'Actions needed').click();
    fixture.detectChanges();
    expect(namesOf(el)).toEqual(['Slow', 'Mid', 'Fast', 'None']);
  });

  it('puts only the sorted column in aria-sort and flips it on a second click', () => {
    const fixture = renderFixture(actions);
    const el = fixture.nativeElement as HTMLElement;
    const sorted = () =>
      [...el.querySelectorAll('thead th[aria-sort]')].map(
        (th) =>
          `${th.querySelector('button')?.textContent?.trim()}:${th.getAttribute('aria-sort')}`,
      );
    expect(sorted()).toEqual(['Lvl req:ascending']);

    headerButton(el, 'XP').click();
    fixture.detectChanges();
    expect(sorted()).toEqual(['XP:ascending']);
    headerButton(el, 'XP').click();
    fixture.detectChanges();
    expect(sorted()).toEqual(['XP:descending']);
    expect(namesOf(el)[0]).toBe('Fast');
  });

  it('uses a real button in every sortable heading and no click handlers on the th', () => {
    // The methods carry a members flag and one a note, so the Members and Notes headings are there too.
    const el = render(
      actions.map((a, i) => ({ ...a, members: false, ...(i === 0 ? { notes: 'A note' } : {}) })),
    );
    const sortable = el.querySelectorAll('thead th button');
    expect(sortable.length).toBeGreaterThanOrEqual(7);
    for (const button of sortable) expect(button.getAttribute('type')).toBe('button');
    expect(el.querySelector('thead th.sortable')).toBeNull();
    expect(el.querySelector('[style]')).toBeNull();
  });
});

describe('SkillActionsTable filtering', () => {
  const actions: SkillAction[] = [
    { name: 'Copper ore', category: 'Ore', levelRequired: 1, experience: 17.5 },
    { name: 'Iron ore', category: 'Ore', levelRequired: 15, experience: 35 },
    { name: 'Amethyst', category: 'Gem', levelRequired: 92, experience: 240 },
  ];

  it('labels the name filter and the category select', () => {
    const el = render(actions);
    for (const id of ['methods-name-filter', 'methods-category']) {
      expect(el.querySelector(`label[for="${id}"]`), id).toBeTruthy();
      expect(el.querySelector(`#${id}`), id).toBeTruthy();
    }
  });

  it('filters by name, case-insensitively, and reports the count', () => {
    const fixture = renderFixture(actions);
    const el = fixture.nativeElement as HTMLElement;
    const input = el.querySelector<HTMLInputElement>('#methods-name-filter')!;
    input.value = 'ORE';
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(namesOf(el)).toEqual(['Copper ore', 'Iron ore']);
    expect(el.querySelector('[role="status"]')?.textContent).toContain('Showing 2 of 3 methods');

    input.value = 'zzz';
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(el.querySelector('.empty-row')?.textContent).toContain('No method matches');
    el.querySelector<HTMLButtonElement>('.empty-row button')!.click();
    fixture.detectChanges();
    expect(namesOf(el).length).toBe(3);
  });

  it('filters by category', () => {
    const fixture = renderFixture(actions);
    const el = fixture.nativeElement as HTMLElement;
    const select = el.querySelector<HTMLSelectElement>('#methods-category')!;
    select.value = 'Gem';
    select.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    expect(namesOf(el)).toEqual(['Amethyst']);
  });
});

describe('SkillActionsTable quest-locked methods', () => {
  const actions: SkillAction[] = [
    { name: 'Open', category: 'A', levelRequired: 1, experience: 10 },
    {
      name: 'Gated',
      category: 'A',
      levelRequired: 2,
      experience: 20,
      questRequirement: 'Big Quest',
    },
  ];

  it('renders a locked row with a lock icon and the quest name, not hidden', () => {
    const el = render(actions);
    expect(namesOf(el)).toEqual(['Open', 'Gated']);
    const row = el.querySelectorAll('tbody tr')[1];
    expect(row.classList).toContain('row-quest-locked');
    const tag = row.querySelector('.quest-tag')!;
    expect(tag.classList).toContain('quest-tag--locked');
    expect(tag.textContent).toContain('Needs Big Quest');
    expect(tag.textContent).toContain('Locked');
    expect(tag.querySelector('app-icon svg path, app-icon svg rect')).toBeTruthy();
    expect(el.querySelectorAll('tbody tr')[0].querySelector('.quest-tag')).toBeNull();
  });

  it('keeps the quest name but drops the locked state once the quest is ticked', () => {
    const el = renderFixture(actions, { completedQuests: new Set(['Big Quest']) })
      .nativeElement as HTMLElement;
    const row = el.querySelectorAll('tbody tr')[1];
    expect(row.classList).not.toContain('row-quest-locked');
    expect(row.querySelector('.quest-tag')?.classList).not.toContain('quest-tag--locked');
    expect(row.querySelector('.quest-tag')?.textContent).not.toContain('Locked');
    expect(row.querySelector('.quest-tag')?.textContent).toContain('Needs Big Quest');
  });
});

describe('SkillActionsTable prices', () => {
  it('takes the Grand Exchange tax off an output price', () => {
    const fixture = renderFixture([
      { name: 'Dear', category: 'A', levelRequired: 1, experience: 1, itemId: 1 },
      { name: 'Cheap', category: 'A', levelRequired: 1, experience: 1, itemId: 2 },
    ]);
    const table = fixture.componentInstance;
    table.prices.set({ 1: 1000, 2: 50 });
    const [dear, cheap] = table.actions();
    // 2% of 1,000 is 20; below 100 gp the tax is a flat 1.
    expect(table.getOutputPrice(dear)).toBe(980);
    expect(table.getOutputPrice(cheap)).toBe(49);
  });
});

/** The text of one body column, found by its heading, for every row. */
const columnTexts = (el: HTMLElement, heading: string): string[] => {
  const headings = [...el.querySelectorAll('thead th')].map((th) => th.textContent?.trim() ?? '');
  const at = headings.findIndex((text) => text.startsWith(heading));
  // The method name is a row header, so body cells are one position behind the headings.
  return [...el.querySelectorAll('tbody tr')].map(
    (row) => row.querySelectorAll('td')[at - 1]?.textContent?.replace(/\s+/g, ' ').trim() ?? '',
  );
};

describe('SkillActionsTable filtering by name and category together', () => {
  const actions: SkillAction[] = [
    { name: 'Copper ore', category: 'Ore', levelRequired: 1, experience: 17.5 },
    { name: 'Iron ore', category: 'Ore', levelRequired: 15, experience: 35 },
    { name: 'Gem rocks', category: 'Gem', levelRequired: 40, experience: 65 },
    { name: 'Amethyst', category: 'Gem', levelRequired: 92, experience: 240 },
  ];

  it('keeps only the methods that match both, and clearing the filters restores them all', () => {
    const fixture = renderFixture(actions);
    const el = fixture.nativeElement as HTMLElement;
    const input = el.querySelector<HTMLInputElement>('#methods-name-filter')!;
    const select = el.querySelector<HTMLSelectElement>('#methods-category')!;

    select.value = 'Ore';
    select.dispatchEvent(new Event('change'));
    input.value = 'o';
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    // "o" matches Copper ore, Iron ore and Gem rocks; only the first two are in the Ore category.
    expect(namesOf(el)).toEqual(['Copper ore', 'Iron ore']);
    expect(el.querySelector('[role="status"]')?.textContent).toContain('Showing 2 of 4 methods');

    input.value = 'iron';
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(namesOf(el)).toEqual(['Iron ore']);

    // A name from another category matches nothing while the category is set.
    input.value = 'amethyst';
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(namesOf(el)).toEqual([]);
    expect(el.querySelector('.empty-row')?.textContent).toContain('No method matches');

    el.querySelector<HTMLButtonElement>('.empty-row button')!.click();
    fixture.detectChanges();
    expect(namesOf(el).length).toBe(4);
    expect(input.value).toBe('');
    expect(select.value).toBe('');
  });
});

describe('SkillActionsTable XP for a skill whose entries carry totalXp only (farming)', () => {
  const crops: SkillAction[] = [
    {
      name: 'Potato',
      category: 'Allotment',
      levelRequired: 1,
      plantXp: 8,
      harvestXp: 9,
      totalXp: 17,
    },
    {
      name: 'Onion',
      category: 'Allotment',
      levelRequired: 5,
      plantXp: 9.5,
      harvestXp: 10.5,
      totalXp: 20,
    },
    { name: 'Compost', category: 'Other', levelRequired: 1, harvestXp: 0, totalXp: 0 },
  ];

  it('shows the total XP and an action count instead of dashes', () => {
    const el = renderFixture(crops, { currentXp: 0, targetXp: 1000 }, 'farming')
      .nativeElement as HTMLElement;
    expect(columnTexts(el, 'XP')).toEqual(['17.0', '0.0', '20.0']);
    // ceil(1000 / 17) = 59 and 1000 / 20 = 50; Compost has no XP, so no count.
    expect(columnTexts(el, 'Actions needed')).toEqual(['59', '—', '50']);
  });

  it('sorts by that XP, and by actions needed', () => {
    const fixture = renderFixture(crops, { currentXp: 0, targetXp: 1000 }, 'farming');
    const el = fixture.nativeElement as HTMLElement;
    headerButton(el, 'XP').click();
    fixture.detectChanges();
    headerButton(el, 'XP').click();
    fixture.detectChanges();
    expect(namesOf(el)).toEqual(['Onion', 'Potato', 'Compost']);
    headerButton(el, 'Actions needed').click();
    fixture.detectChanges();
    expect(namesOf(el)).toEqual(['Onion', 'Potato', 'Compost']);
  });

  it('applies an XP bonus to the total, as it does to an experience figure', () => {
    const el = renderFixture(crops, { targetXp: 1000, xpBonusMultiplier: 2 }, 'farming')
      .nativeElement as HTMLElement;
    expect(columnTexts(el, 'XP')[0]).toBe('17.0 (34.0)');
    expect(columnTexts(el, 'Actions needed')[0]).toBe('30');
  });

  it('shows no GP/XP or Total figure for farming, where the item id is not the product (a seed is a cost)', () => {
    const fixture = renderFixture(
      [
        { name: 'Seeded', category: 'A', levelRequired: 1, totalXp: 10, itemId: 7 },
        { name: 'Nothing', category: 'A', levelRequired: 2, itemId: 8 },
      ],
      { targetXp: 1000 },
      'farming',
    );
    const table = fixture.componentInstance;
    table.prices.set({ 7: 1000, 8: 1000 });
    fixture.detectChanges();
    const [seeded, nothing] = table.actions();
    expect(table.getOutputPrice(seeded)).toBeNull();
    expect(table.getGpPerXp(seeded)).toBeNull();
    expect(table.getTotal(seeded)).toBeNull();
    expect(table.getGpPerXp(nothing)).toBeNull();
    expect(table.baseXp(nothing)).toBeNull();
    expect(table.baseXp(seeded)).toBe(10);

    const el = fixture.nativeElement as HTMLElement;
    const headings = [...el.querySelectorAll('thead th')].map((th) => th.textContent?.trim());
    for (const priced of ['Output', 'GP/XP', 'Total']) {
      expect(headings.some((h) => h?.startsWith(priced))).toBe(false);
    }
    // No "+" income figure anywhere in the rows, and no Output toggle.
    expect(el.querySelector('tbody .profit-positive')).toBeNull();
    expect(el.querySelector('.column-toggles')).toBeNull();
  });

  it('prices the item id as a product by default, as every other skill does', () => {
    const fixture = renderFixture(
      [{ name: 'Seeded', category: 'A', levelRequired: 1, totalXp: 10, itemId: 7 }],
      {},
      'mining',
    );
    const table = fixture.componentInstance;
    table.prices.set({ 7: 1000 });
    const [seeded] = table.actions();
    // 1,000 less 2% tax is 980, over 10 XP.
    expect(table.getGpPerXp(seeded)).toBe(98);
  });

  const seeded: SkillAction[] = [
    { name: 'Seeded', category: 'A', levelRequired: 1, totalXp: 10, itemId: 7 },
  ];
  const hintOf = (skill: string) =>
    renderFixture(seeded, {}, skill).nativeElement.querySelector('.methods__hint').textContent;

  it('mentions the Grand Exchange tax in the intro where output prices are shown', () => {
    expect(hintOf('mining')).toContain('Grand Exchange tax');
  });

  it('leaves the Grand Exchange tax out of the intro when the item id is not the product', () => {
    expect(hintOf('farming')).not.toContain('Grand Exchange');
  });

  it('leaves the Grand Exchange tax out of the intro when no action has an item to price', () => {
    // Agility, thieving and sailing have no item ids: the table has no Output column either.
    const el = renderFixture(
      [{ name: 'Rooftop lap', category: 'Course', levelRequired: 1, experience: 10 }],
      {},
      'agility',
    ).nativeElement as HTMLElement;
    expect(el.querySelector('.methods__hint')!.textContent).not.toContain('Grand Exchange');
    const headings = [...el.querySelectorAll('thead th')].map((th) => th.textContent?.trim());
    expect(headings.some((h) => h?.startsWith('Output'))).toBe(false);
  });

  it('keeps showing an experience figure exactly as before', () => {
    const el = renderFixture(
      [{ name: 'Copper ore', category: 'Ore', levelRequired: 1, experience: 17.5 }],
      { targetXp: 175 },
    ).nativeElement as HTMLElement;
    expect(columnTexts(el, 'XP')).toEqual(['17.5']);
    expect(columnTexts(el, 'Actions needed')).toEqual(['10']);
  });

  it('shows the explanatory line when the page passes one', () => {
    const fixture = renderFixture(crops, { xpNote: 'About this XP figure.' }, 'farming');
    const hints = (fixture.nativeElement as HTMLElement).querySelectorAll('.methods__hint');
    expect(hints.length).toBe(2);
    expect(hints[1].textContent).toContain('About this XP figure.');
  });

  it('has just the one hint line otherwise', () => {
    const el = renderFixture(crops, {}, 'farming').nativeElement as HTMLElement;
    expect(el.querySelectorAll('.methods__hint').length).toBe(1);
  });
});

describe('SkillActionsTable layout details', () => {
  it('puts XP and Actions needed straight after the method name', () => {
    const el = render([{ name: 'A', category: 'X', levelRequired: 1, experience: 5 }]);
    const headings = [...el.querySelectorAll('thead th')].map((th) => th.textContent?.trim());
    expect(headings.slice(0, 3)).toEqual([
      expect.stringContaining('Method'),
      expect.stringContaining('XP'),
      expect.stringContaining('Actions needed'),
    ]);
  });

  it('keeps the icon column on every row but boxes only rows with an item whose icon may load', () => {
    const el = render([
      { name: 'With item', category: 'A', levelRequired: 1, experience: 5, itemId: 1 },
      { name: 'Without item', category: 'A', levelRequired: 2, experience: 5 },
    ]);
    const slots = [...el.querySelectorAll('tbody .item-icon-slot')];
    expect(slots.length).toBe(2);
    expect(slots.map((slot) => slot.classList.contains('item-icon-slot--empty'))).toEqual([
      true,
      false,
    ]);
  });

  it('leaves the Notes column out when no method has a note', () => {
    const without = render([{ name: 'A', category: 'X', levelRequired: 1, experience: 5 }]);
    expect(without.querySelector('.notes-cell')).toBeNull();
    expect(
      [...without.querySelectorAll('thead th')].some((th) => /Notes/.test(th.textContent ?? '')),
    ).toBe(false);
  });

  it('keeps the Notes column when a method has a note', () => {
    const withNote = render([
      { name: 'A', category: 'X', levelRequired: 1, experience: 5, notes: 'Careful' },
      { name: 'B', category: 'X', levelRequired: 2, experience: 5 },
    ]);
    expect([...withNote.querySelectorAll('.notes-cell')].map((c) => c.textContent?.trim())).toEqual(
      ['Careful', '—'],
    );
  });

  it('has no icon slot at all in a table with no items', () => {
    const el = render([{ name: 'A', category: 'X', levelRequired: 1, experience: 5 }]);
    expect(el.querySelector('.item-icon-slot')).toBeNull();
  });
});

const headingsOf = (el: HTMLElement) =>
  [...el.querySelectorAll('thead th')].map((th) => th.textContent?.trim() ?? '');
const hasHeading = (el: HTMLElement, heading: string) =>
  headingsOf(el).some((h) => h.startsWith(heading));
const toggleLabels = (el: HTMLElement) =>
  [...el.querySelectorAll('.column-toggles label')].map((l) => l.textContent?.trim());

describe('SkillActionsTable rows whose item is their own ingredient (prayer, firemaking)', () => {
  const bones: SkillAction[] = [
    {
      name: 'Bones',
      category: 'Bones',
      levelRequired: 1,
      experience: 4.5,
      members: false,
      itemId: 526,
      ingredients: [{ name: 'Bones', itemId: 526, quantity: 1 }],
    },
  ];

  it('has no Output or Profit column, no such toggle and no tax sentence', () => {
    const el = renderFixture(bones, {}, 'prayer').nativeElement as HTMLElement;
    expect(hasHeading(el, 'Output')).toBe(false);
    expect(hasHeading(el, 'Profit')).toBe(false);
    expect(toggleLabels(el)).toEqual(['Materials']);
    expect(el.querySelector('.methods__hint')!.textContent).not.toContain('Grand Exchange');
  });

  it('keeps Materials, Mat cost, GP/XP and Total, with the cost shown as a negative figure', () => {
    const fixture = renderFixture(bones, { targetXp: 450 }, 'prayer');
    const el = fixture.nativeElement as HTMLElement;
    for (const heading of ['Materials', 'Mat cost', 'GP/XP', 'Total'])
      expect(hasHeading(el, heading), heading).toBe(true);

    fixture.componentInstance.prices.set({ 526: 1000 });
    fixture.detectChanges();
    // 1,000 gp of bones for 4.5 XP is -222.2 gp per XP; 100 actions of 4.5 XP make -100,000 gp.
    expect(columnTexts(el, 'Mat cost')).toEqual(['1,000']);
    expect(columnTexts(el, 'GP/XP')).toEqual(['-222.2']);
    expect(columnTexts(el, 'Total')).toEqual(['-100k']);
    expect(el.querySelector('tbody .profit-negative')).toBeTruthy();
    expect(el.querySelector('tbody .profit-positive')).toBeNull();
  });

  it('shows dashes, not figures, until the ingredient has a price', () => {
    const el = renderFixture(bones, { targetXp: 450 }, 'firemaking').nativeElement as HTMLElement;
    expect(columnTexts(el, 'GP/XP')).toEqual(['—']);
    expect(columnTexts(el, 'Total')).toEqual(['—']);
  });

  it('gives GP/XP thousands separators', () => {
    const fixture = renderFixture(
      [{ name: 'Dear', category: 'A', levelRequired: 1, experience: 1, itemId: 1 }],
      { targetXp: 10 },
      'mining',
    );
    fixture.componentInstance.prices.set({ 1: 2100 });
    fixture.detectChanges();
    // 2,100 less 2% tax is 2,058 gp over 1 XP.
    expect(columnTexts(fixture.nativeElement as HTMLElement, 'GP/XP')).toEqual(['+2,058.0']);
  });
});

describe('SkillActionsTable categories whose item id is not the product', () => {
  const birdhouses: SkillAction[] = [
    {
      name: 'Regular birdhouse',
      category: 'Birdhouse',
      levelRequired: 5,
      experience: 280,
      members: true,
      itemId: 21512,
    },
  ];
  const snare: SkillAction = {
    name: 'Crimson swift',
    category: 'Bird Snare',
    levelRequired: 1,
    experience: 34,
    members: true,
    itemId: 10088,
  };

  it('shows no output, profit or price-derived column for hunter birdhouse rows alone', () => {
    const fixture = renderFixture(birdhouses, { targetXp: 1000 }, 'hunter');
    const el = fixture.nativeElement as HTMLElement;
    fixture.componentInstance.prices.set({ 21512: 5000 });
    fixture.detectChanges();
    for (const heading of ['Output', 'Profit', 'GP/XP', 'Total', 'Materials'])
      expect(hasHeading(el, heading), heading).toBe(false);
    expect(el.querySelector('.column-toggles')).toBeNull();
    expect(el.querySelector('tbody .profit-positive')).toBeNull();
    expect(el.querySelector('.methods__hint')!.textContent).not.toContain('Grand Exchange');
  });

  it('leaves the birdhouse cells as dashes and still prices the other hunter rows', () => {
    const fixture = renderFixture([...birdhouses, snare], { targetXp: 1000 }, 'hunter');
    const el = fixture.nativeElement as HTMLElement;
    fixture.componentInstance.prices.set({ 21512: 5000, 10088: 300 });
    fixture.detectChanges();
    expect(hasHeading(el, 'Output')).toBe(true);
    const names = namesOf(el);
    const at = (name: string) => names.indexOf(name);
    // Rows sort by level: Crimson swift first, the birdhouse second.
    expect(columnTexts(el, 'Output')[at('Crimson swift')]).toBe('294');
    expect(columnTexts(el, 'Output')[at('Regular birdhouse')]).toBe('—');
    expect(columnTexts(el, 'GP/XP')[at('Regular birdhouse')]).toBe('—');
    expect(columnTexts(el, 'Total')[at('Regular birdhouse')]).toBe('—');
    const birdhouseRow = el.querySelectorAll('tbody tr')[at('Regular birdhouse')];
    expect(birdhouseRow.querySelector('.profit-positive')).toBeNull();
  });

  it('shows no price column for magic, whose only item ids are bolts enchanted ten at a time', () => {
    const bolts: SkillAction[] = [
      {
        name: 'Enchant opal bolts (×10)',
        category: 'Enchant Bolt',
        levelRequired: 4,
        experience: 9,
        members: false,
        itemId: 9236,
      },
      {
        name: 'Wind strike',
        category: 'Standard Combat',
        levelRequired: 1,
        experience: 5.5,
        members: false,
      },
    ];
    const fixture = renderFixture(bolts, { targetXp: 1000 }, 'magic');
    const el = fixture.nativeElement as HTMLElement;
    fixture.componentInstance.prices.set({ 9236: 100 });
    fixture.detectChanges();
    expect(headingsOf(el).map((h) => h.replace(/\s+/g, ' '))).toEqual([
      'Method',
      'XP',
      'Actions needed',
      'Category',
      'Lvl req',
      'Members',
    ]);
    expect(el.querySelector('.column-toggles')).toBeNull();
    expect(el.querySelector('tbody .profit-positive, tbody .profit-negative')).toBeNull();
  });
});

describe('SkillActionsTable price and image requests', () => {
  afterEach(() => vi.restoreAllMocks());

  /** Renders the table and returns the ids the price batch request and the image batch call carried. */
  function requestedIds(actions: SkillAction[], skill: string) {
    const images = vi
      .spyOn(ImageService.prototype, 'getItemImagesBatch')
      .mockResolvedValue(new Map());
    renderFixture(actions, {}, skill);
    const priceRequests = TestBed.inject(HttpTestingController).match((r) =>
      r.url.endsWith('/prices/batch'),
    );
    // One load is one price request and one image call.
    expect(priceRequests.length).toBe(1);
    expect(images).toHaveBeenCalledTimes(1);
    return {
      prices: priceRequests[0].request.body as number[],
      images: images.mock.calls[0][0] as number[],
    };
  }

  const row = (extra: Partial<SkillAction>): SkillAction => ({
    name: 'Row',
    category: 'A',
    levelRequired: 1,
    experience: 10,
    ...extra,
  });

  it("asks for the price of a product row's item, and for its image", () => {
    const { prices, images } = requestedIds([row({ itemId: 7 })], 'mining');
    expect(prices).toContain(7);
    expect(images).toContain(7);
  });

  it('leaves the item id of a non-product row out of the price request but keeps its image', () => {
    const { prices, images } = requestedIds(
      [row({ itemId: 7, category: 'Birdhouse' }), row({ name: 'Other', itemId: 8 })],
      'hunter',
    );
    expect(prices).not.toContain(7);
    expect(images).toContain(7);
    expect(prices).toContain(8);
    expect(images).toContain(8);
  });

  it('sends no price request at all when no row has anything to price', () => {
    const images = vi
      .spyOn(ImageService.prototype, 'getItemImagesBatch')
      .mockResolvedValue(new Map());
    renderFixture([row({ itemId: 7 })], {}, 'farming');
    expect(
      TestBed.inject(HttpTestingController).match((r) => r.url.endsWith('/prices/batch')).length,
    ).toBe(0);
    expect(images).toHaveBeenCalledTimes(1);
    expect(images.mock.calls[0][0]).toEqual([7]);
  });

  it('asks for the price of an ingredient and of an output item, not of a consumed itemId', () => {
    const { prices, images } = requestedIds(
      [
        row({
          itemId: 526,
          ingredients: [{ name: 'Bones', itemId: 526, quantity: 1 }],
          outputItemId: 99,
        }),
        row({
          name: 'Eaten',
          itemId: 11,
          ingredients: [{ name: 'Thing', itemId: 12, quantity: 2 }],
        }),
      ],
      'mining',
    );
    expect(prices.sort()).toEqual([12, 526, 99].sort());
    expect(prices).not.toContain(11);
    expect(images).toContain(11);
  });
});

describe('SkillActionsTable empty-row colspan', () => {
  it('spans exactly the visible columns, and follows the column toggles', () => {
    const fixture = renderFixture(
      [
        {
          name: 'Cooked',
          category: 'A',
          levelRequired: 1,
          experience: 10,
          members: true,
          notes: 'Note',
          outputItemId: 2,
          ingredients: [{ name: 'Raw', itemId: 1, quantity: 1 }],
        },
      ],
      {},
      'cooking',
    );
    const el = fixture.nativeElement as HTMLElement;
    const filter = el.querySelector<HTMLInputElement>('#methods-name-filter')!;
    filter.value = 'zzz';
    filter.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    const span = () => Number(el.querySelector('.empty-row')!.getAttribute('colspan'));
    // Method, XP, Actions, Category, Lvl, Members, Materials, Mat cost, Output, Profit, GP/XP, Total, Notes.
    expect(span()).toBe(13);
    expect(span()).toBe(el.querySelectorAll('thead th').length);

    fixture.componentInstance.showMaterials.set(false);
    fixture.componentInstance.showProfit.set(false);
    fixture.detectChanges();
    expect(span()).toBe(10);
    expect(span()).toBe(el.querySelectorAll('thead th').length);
  });

  it('spans the five columns of a table with no prices, notes or members flags', () => {
    const fixture = renderFixture(
      [{ name: 'A', category: 'X', levelRequired: 1, experience: 5 }],
      {},
      'agility',
    );
    const el = fixture.nativeElement as HTMLElement;
    const filter = el.querySelector<HTMLInputElement>('#methods-name-filter')!;
    filter.value = 'zzz';
    filter.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(el.querySelector('.empty-row')!.getAttribute('colspan')).toBe('5');
    expect(el.querySelectorAll('thead th').length).toBe(5);
  });
});

describe('SkillActionsTable GP/XP sign', () => {
  it('gives a positive GP/XP the same "+" as Profit and Total, and leaves a negative one as it is', () => {
    const fixture = renderFixture(
      [
        { name: 'Dear', category: 'A', levelRequired: 1, experience: 1, itemId: 1 },
        {
          name: 'Loss',
          category: 'A',
          levelRequired: 2,
          experience: 10,
          ingredients: [{ name: 'Thing', itemId: 2, quantity: 1 }],
          outputItemId: 3,
        },
      ],
      { targetXp: 10 },
      'mining',
    );
    fixture.componentInstance.prices.set({ 1: 2100, 2: 1000, 3: 100 });
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    // 2,058 gp over 1 XP; 98 gp (100 less 2%) minus 1,000 gp of materials over 10 XP.
    expect(columnTexts(el, 'GP/XP')).toEqual(['+2,058.0', '-90.2']);
    expect(columnTexts(el, 'Profit')).toEqual(['—', '-902']);
  });
});

describe('SkillActionsTable quest wording in the intro', () => {
  const hint = (el: HTMLElement) => el.querySelector('.methods__hint')!.textContent!;

  it('leaves the lock out of the intro where no method needs a quest', () => {
    const plain = render([{ name: 'A', category: 'X', levelRequired: 1, experience: 5 }]);
    expect(hint(plain)).toContain('Methods above your level are dimmed.');
    expect(hint(plain)).not.toContain('lock');
  });

  it('mentions the lock in the intro where a method needs a quest', () => {
    const gated = render([
      { name: 'A', category: 'X', levelRequired: 1, experience: 5, questRequirement: 'Big Quest' },
    ]);
    expect(hint(gated)).toContain(
      'Methods above your level are dimmed, and methods that need a quest you have not ticked are marked with a lock.',
    );
  });
});

describe('SkillActionsTable when the price request fails', () => {
  const failure = 'Prices could not be loaded, so price columns show a dash.';
  const priced: SkillAction[] = [
    { name: 'Ore', category: 'A', levelRequired: 1, experience: 5, itemId: 1 },
  ];
  const status = (el: HTMLElement) => el.querySelector('.methods__status')!.textContent!;
  const answer = (fixture: ComponentFixture<SkillActionsTable>, ok: boolean) => {
    const request = TestBed.inject(HttpTestingController).expectOne((r) =>
      r.url.endsWith('/prices/batch'),
    );
    if (ok) request.flush({ 1: 100 });
    else request.flush('no', { status: 500, statusText: 'Server Error' });
    fixture.detectChanges();
  };

  it('says so in the polite status line and shows dashes', () => {
    const fixture = renderFixture(priced, {}, 'mining');
    const el = fixture.nativeElement as HTMLElement;
    expect(status(el)).not.toContain(failure);
    answer(fixture, false);
    expect(status(el)).toContain(failure);
    expect(el.querySelector('.methods__status')!.getAttribute('role')).toBe('status');
    expect(columnTexts(el, 'Output')).toEqual(['—']);
  });

  it('does not say it when the prices load', () => {
    const fixture = renderFixture(priced, {}, 'mining');
    answer(fixture, true);
    expect(status(fixture.nativeElement as HTMLElement)).not.toContain(failure);
    expect(columnTexts(fixture.nativeElement as HTMLElement, 'Output')).toEqual(['98']);
  });

  it('clears the line when a later request succeeds', () => {
    const fixture = renderFixture(priced, {}, 'mining');
    answer(fixture, false);
    const table = fixture.componentInstance;
    (table as unknown as { loadPrices(a: SkillAction[]): void }).loadPrices(table.actions());
    answer(fixture, true);
    expect(status(fixture.nativeElement as HTMLElement)).not.toContain(failure);
  });

  it('says nothing on a skill with no price columns, and sends no request', () => {
    const fixture = renderFixture(
      [{ name: 'A', category: 'X', levelRequired: 1, experience: 5 }],
      {},
      'mining',
    );
    expect(
      TestBed.inject(HttpTestingController).match((r) => r.url.endsWith('/prices/batch')).length,
    ).toBe(0);
    fixture.componentInstance.pricesFailed.set(true);
    fixture.detectChanges();
    expect(status(fixture.nativeElement as HTMLElement)).not.toContain(failure);
  });
});

describe('SkillActionsTable GP/XP and Total with an XP bonus', () => {
  const materialsOnly = (extra: Partial<SkillAction> = {}): SkillAction => ({
    name: 'Bones',
    category: 'Bones',
    levelRequired: 1,
    experience: 4,
    ingredients: [{ name: 'Bones', itemId: 2, quantity: 1 }],
    ...extra,
  });

  it('divides a materials-only cost by the boosted XP and leaves Total as cost times actions', () => {
    const price = 1000;
    const fixture = renderFixture(
      [materialsOnly()],
      { targetXp: 1000, xpBonusMultiplier: 3.5 },
      'prayer',
    );
    const table = fixture.componentInstance;
    table.prices.set({ 2: price });
    fixture.detectChanges();
    const [action] = table.actions();
    const boosted = 4 * 3.5;
    const actionsNeeded = Math.ceil(1000 / boosted);
    expect(table.getEffectiveXp(action)).toBe(boosted);
    expect(table.getGpPerXp(action)).toBeCloseTo(-price / boosted, 10);
    // Total is the cost of one action times the actions needed at the boosted XP, as without a bonus.
    expect(table.getTotal(action)).toBeCloseTo(-price * actionsNeeded, 6);
    const el = fixture.nativeElement as HTMLElement;
    expect(columnTexts(el, 'XP')[0]).toContain('14');
    expect(columnTexts(el, 'GP/XP')).toEqual(['-71.4']);
    expect(columnTexts(el, 'Total')).toEqual(['-72k']);
  });

  it('falls to cost times the fewer actions needed once the bonus is on', () => {
    const fixture = renderFixture([materialsOnly()], { targetXp: 1000 }, 'prayer');
    const table = fixture.componentInstance;
    table.prices.set({ 2: 1000 });
    const [action] = table.actions();
    // No bonus: 250 actions at 4 XP, 1,000 gp each.
    expect(table.getGpPerXp(action)).toBe(-250);
    expect(table.getTotal(action)).toBeCloseTo(-250_000, 6);
    fixture.componentRef.setInput('xpBonusMultiplier', 3.5);
    // The same price: the cost per action is unchanged, only the actions needed (72) fall.
    expect(table.getTotal(action)).toBeCloseTo(-72_000, 6);
  });

  it('keeps base XP for an Ensouled Head row under the bonus', () => {
    const fixture = renderFixture(
      [materialsOnly({ name: 'Head', category: 'Ensouled Head', experience: 10 })],
      { targetXp: 1000, xpBonusMultiplier: 3.5 },
      'prayer',
    );
    const table = fixture.componentInstance;
    table.prices.set({ 2: 1000 });
    const [action] = table.actions();
    expect(table.getEffectiveXp(action)).toBe(10);
    expect(table.getGpPerXp(action)).toBe(-100);
    expect(table.getTotal(action)).toBeCloseTo(-100_000, 6);
  });

  it('divides an output-only row by the XP including an outfit bonus', () => {
    const fixture = renderFixture(
      [{ name: 'Ore', category: 'A', levelRequired: 1, experience: 10, itemId: 1 }],
      { targetXp: 1000, xpBonusMultiplier: 1.05 },
      'mining',
    );
    const table = fixture.componentInstance;
    table.prices.set({ 1: 2100 });
    const [action] = table.actions();
    // 2,058 gp after tax over 10.5 XP; 96 actions of 2,058 gp.
    expect(table.getGpPerXp(action)).toBeCloseTo(2058 / 10.5, 10);
    expect(table.getTotal(action)).toBeCloseTo(2058 * 96, 6);
  });

  it('uses the fixed Goldsmith gauntlets XP for Gold bar in GP/XP and Total, and base XP for other bars', () => {
    const fixture = renderFixture(
      [
        {
          name: 'Gold bar',
          category: 'Bars',
          levelRequired: 40,
          experience: 22.5,
          outputItemId: 10,
          ingredients: [{ name: 'Gold ore', itemId: 11, quantity: 1 }],
        },
        {
          name: 'Iron bar',
          category: 'Bars',
          levelRequired: 15,
          experience: 12.5,
          outputItemId: 20,
          ingredients: [{ name: 'Iron ore', itemId: 21, quantity: 1 }],
        },
      ],
      { targetXp: 1000, goldsmiithGauntlets: true },
      'smithing',
    );
    const table = fixture.componentInstance;
    table.prices.set({ 10: 500, 11: 200, 20: 300, 21: 100 });
    fixture.detectChanges();
    const gold = table.actions().find((a) => a.name === 'Gold bar')!;
    const iron = table.actions().find((a) => a.name === 'Iron bar')!;

    const goldProfit = priceAfterTax(500) - 200;
    expect(table.getEffectiveXp(gold)).toBe(56.2);
    expect(table.getGpPerXp(gold)).toBeCloseTo(goldProfit / 56.2, 10);
    expect(table.getTotal(gold)).toBeCloseTo(goldProfit * Math.ceil(1000 / 56.2), 6);

    const ironProfit = priceAfterTax(300) - 100;
    expect(table.getEffectiveXp(iron)).toBe(12.5);
    expect(table.getGpPerXp(iron)).toBeCloseTo(ironProfit / 12.5, 10);
    expect(table.getTotal(iron)).toBeCloseTo(ironProfit * Math.ceil(1000 / 12.5), 6);

    const el = fixture.nativeElement as HTMLElement;
    const xpCells = columnTexts(el, 'XP');
    const rows = namesOf(el);
    expect(xpCells[rows.indexOf('Gold bar')]).toContain('22.5');
    expect(xpCells[rows.indexOf('Gold bar')]).toContain('(56.2)');
    expect(xpCells[rows.indexOf('Iron bar')]).not.toContain('(');
  });

  it('sorts GP/XP and Total with the same bonus-aware figures', () => {
    const fixture = renderFixture(
      [
        materialsOnly({ name: 'Cheap', ingredients: [{ name: 'A', itemId: 2, quantity: 1 }] }),
        materialsOnly({ name: 'Dear', ingredients: [{ name: 'B', itemId: 3, quantity: 1 }] }),
      ],
      { targetXp: 1000, xpBonusMultiplier: 3.5 },
      'prayer',
    );
    fixture.componentInstance.prices.set({ 2: 100, 3: 1000 });
    fixture.componentInstance.sortBy('gpPerXp');
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(namesOf(el)).toEqual(['Dear', 'Cheap']);
    fixture.componentInstance.sortBy('total');
    fixture.detectChanges();
    expect(namesOf(el)).toEqual(['Dear', 'Cheap']);
  });
});

describe('SkillActionsTable icons that never load', () => {
  afterEach(() => vi.restoreAllMocks());
  const actions: SkillAction[] = [
    { name: 'With item', category: 'A', levelRequired: 1, experience: 5, itemId: 1 },
    { name: 'Other item', category: 'A', levelRequired: 2, experience: 5, itemId: 2 },
  ];
  const states = (el: HTMLElement) =>
    [...el.querySelectorAll('tbody .item-icon-slot')].map((slot) => ({
      empty: slot.classList.contains('item-icon-slot--empty'),
      img: slot.querySelector('img') != null,
    }));

  it('shows the placeholder box while the batch is in flight', () => {
    vi.spyOn(ImageService.prototype, 'getItemImagesBatch').mockReturnValue(
      new Promise(() => undefined),
    );
    const fixture = renderFixture(actions);
    expect(states(fixture.nativeElement)).toEqual([
      { empty: true, img: false },
      { empty: true, img: false },
    ]);
  });

  it('drops the box for rows still without an icon once the batch fails', async () => {
    vi.spyOn(ImageService.prototype, 'getItemImagesBatch').mockRejectedValue(new Error('down'));
    const fixture = renderFixture(actions);
    await new Promise((resolve) => setTimeout(resolve));
    fixture.detectChanges();
    expect(states(fixture.nativeElement)).toEqual([
      { empty: false, img: false },
      { empty: false, img: false },
    ]);
  });

  it('ignores a settled earlier batch while a later one is still in flight', async () => {
    let settleA!: (map: Map<number, string>) => void;
    let settleB!: (map: Map<number, string>) => void;
    const spy = vi
      .spyOn(ImageService.prototype, 'getItemImagesBatch')
      .mockReturnValueOnce(new Promise((resolve) => (settleA = resolve)))
      .mockReturnValueOnce(new Promise((resolve) => (settleB = resolve)));
    const fixture = renderFixture(actions);
    const table = fixture.componentInstance;
    expect(spy).toHaveBeenCalledTimes(1);
    // A second batch, for ids that are not cached, starts while the first is in flight.
    TestBed.inject(SkillSnapshotStore).set({
      skill: 'otherskill',
      actions: [
        { name: 'Third', category: 'A', levelRequired: 3, experience: 5, itemId: 3 },
        { name: 'Fourth', category: 'A', levelRequired: 4, experience: 5, itemId: 4 },
      ],
      quests: [],
      outfit: null,
    });
    fixture.componentRef.setInput('skillName', 'otherskill');
    fixture.detectChanges();
    expect(spy).toHaveBeenCalledTimes(2);

    settleA(new Map());
    await new Promise((resolve) => setTimeout(resolve));
    fixture.detectChanges();
    expect(table.imagesSettled()).toBe(false);
    expect(states(fixture.nativeElement).every((slot) => slot.empty)).toBe(true);

    settleB(new Map());
    await new Promise((resolve) => setTimeout(resolve));
    fixture.detectChanges();
    expect(table.imagesSettled()).toBe(true);
    expect(states(fixture.nativeElement).every((slot) => !slot.empty)).toBe(true);
  });

  it('shows the icon that loaded and drops the box for the one that did not', async () => {
    vi.spyOn(ImageService.prototype, 'getItemImagesBatch').mockResolvedValue(
      new Map([[1, 'data:image/png;base64,AAAA']]),
    );
    const fixture = renderFixture(actions);
    await new Promise((resolve) => setTimeout(resolve));
    fixture.detectChanges();
    expect(states(fixture.nativeElement)).toEqual([
      { empty: false, img: true },
      { empty: false, img: false },
    ]);
  });
});

describe('SkillActionsTable sorting every sortable column', () => {
  // Four rows have a value in every column; "Delta" has none where the data can lack one: no
  // category, XP, members flag, price for its ingredient, output item or note. The values are chosen so
  // that no two columns sort the rows into the same order (Members, a yes/no column, aside), so a sort
  // that read another column's value would put the rows in the wrong order.
  const rows: SkillAction[] = [
    {
      name: 'Bravo',
      category: 'Beta',
      levelRequired: 30,
      experience: 25,
      members: true,
      notes: 'alpha',
      outputItemId: 11,
      ingredients: [{ name: 'One', itemId: 1, quantity: 1 }],
    },
    {
      name: 'Alpha',
      category: 'Zeta',
      levelRequired: 10,
      experience: 10,
      members: false,
      notes: 'beta',
      outputItemId: 12,
      ingredients: [{ name: 'Two', itemId: 2, quantity: 1 }],
    },
    {
      name: 'Charlie',
      category: 'Delta',
      levelRequired: 20,
      experience: 45,
      members: true,
      notes: 'delta',
      outputItemId: 13,
      ingredients: [{ name: 'Three', itemId: 3, quantity: 1 }],
    },
    {
      name: 'Echo',
      category: 'Gamma',
      levelRequired: 15,
      experience: 40,
      members: false,
      notes: 'gamma',
      outputItemId: 14,
      ingredients: [{ name: 'Four', itemId: 4, quantity: 1 }],
    },
    {
      name: 'Delta',
      category: '',
      levelRequired: 25,
      ingredients: [{ name: 'Unpriced', itemId: 99, quantity: 1 }],
    },
  ];
  // Prices: ingredients 1 to 4 and outputs 11 to 14. For 1,000 XP, the cost, the output after tax, the
  // profit, GP/XP and Total of each row:
  //   Bravo    40  980  +940  +37.6  40 x 940   = 37,600
  //   Alpha   800 1470  +670  +67.0  100 x 670  = 67,000
  //   Charlie 300 1960 +1660  +36.9  23 x 1660  = 38,180
  //   Echo    100  490  +390   +9.8  25 x 390   =  9,750
  // Bravo and Charlie are both members, Alpha and Echo are not (ties, kept in data order).
  const prices = { 1: 40, 2: 800, 3: 300, 4: 100, 11: 1000, 12: 1500, 13: 2000, 14: 500 };
  const cases: {
    col: SortCol;
    heading: string;
    asc: string[];
    ascTexts: string[];
    desc: string[];
    descTexts: string[];
  }[] = [
    {
      col: 'name',
      heading: 'Method',
      asc: ['Alpha', 'Bravo', 'Charlie', 'Delta', 'Echo'],
      ascTexts: ['Alpha', 'Bravo', 'Charlie', 'Delta', 'Echo'],
      desc: ['Echo', 'Delta', 'Charlie', 'Bravo', 'Alpha'],
      descTexts: ['Echo', 'Delta', 'Charlie', 'Bravo', 'Alpha'],
    },
    {
      col: 'category',
      heading: 'Category',
      asc: ['Bravo', 'Charlie', 'Echo', 'Alpha', 'Delta'],
      ascTexts: ['Beta', 'Delta', 'Gamma', 'Zeta', ''],
      desc: ['Alpha', 'Echo', 'Charlie', 'Bravo', 'Delta'],
      descTexts: ['Zeta', 'Gamma', 'Delta', 'Beta', ''],
    },
    {
      col: 'levelRequired',
      heading: 'Lvl req',
      asc: ['Alpha', 'Echo', 'Charlie', 'Delta', 'Bravo'],
      ascTexts: ['10', '15', '20', '25', '30'],
      desc: ['Bravo', 'Delta', 'Charlie', 'Echo', 'Alpha'],
      descTexts: ['30', '25', '20', '15', '10'],
    },
    {
      col: 'experience',
      heading: 'XP',
      asc: ['Alpha', 'Bravo', 'Echo', 'Charlie', 'Delta'],
      ascTexts: ['10.0', '25.0', '40.0', '45.0', '—'],
      desc: ['Charlie', 'Echo', 'Bravo', 'Alpha', 'Delta'],
      descTexts: ['45.0', '40.0', '25.0', '10.0', '—'],
    },
    {
      col: 'members',
      heading: 'Members',
      asc: ['Alpha', 'Echo', 'Bravo', 'Charlie', 'Delta'],
      ascTexts: ['No', 'No', 'Yes', 'Yes', '—'],
      desc: ['Bravo', 'Charlie', 'Alpha', 'Echo', 'Delta'],
      descTexts: ['Yes', 'Yes', 'No', 'No', '—'],
    },
    {
      col: 'matCost',
      heading: 'Mat cost',
      asc: ['Bravo', 'Echo', 'Charlie', 'Alpha', 'Delta'],
      ascTexts: ['40', '100', '300', '800', '—'],
      desc: ['Alpha', 'Charlie', 'Echo', 'Bravo', 'Delta'],
      descTexts: ['800', '300', '100', '40', '—'],
    },
    {
      col: 'output',
      heading: 'Output',
      asc: ['Echo', 'Bravo', 'Alpha', 'Charlie', 'Delta'],
      ascTexts: ['490', '980', '1,470', '1,960', '—'],
      desc: ['Charlie', 'Alpha', 'Bravo', 'Echo', 'Delta'],
      descTexts: ['1,960', '1,470', '980', '490', '—'],
    },
    {
      col: 'profit',
      heading: 'Profit',
      asc: ['Echo', 'Alpha', 'Bravo', 'Charlie', 'Delta'],
      ascTexts: ['+390', '+670', '+940', '+1,660', '—'],
      desc: ['Charlie', 'Bravo', 'Alpha', 'Echo', 'Delta'],
      descTexts: ['+1,660', '+940', '+670', '+390', '—'],
    },
    {
      col: 'gpPerXp',
      heading: 'GP/XP',
      asc: ['Echo', 'Charlie', 'Bravo', 'Alpha', 'Delta'],
      ascTexts: ['+9.8', '+36.9', '+37.6', '+67.0', '—'],
      desc: ['Alpha', 'Bravo', 'Charlie', 'Echo', 'Delta'],
      descTexts: ['+67.0', '+37.6', '+36.9', '+9.8', '—'],
    },
    {
      col: 'notes',
      heading: 'Notes',
      asc: ['Bravo', 'Alpha', 'Charlie', 'Echo', 'Delta'],
      ascTexts: ['alpha', 'beta', 'delta', 'gamma', '—'],
      desc: ['Echo', 'Charlie', 'Alpha', 'Bravo', 'Delta'],
      descTexts: ['gamma', 'delta', 'beta', 'alpha', '—'],
    },
    {
      col: 'actionsNeeded',
      heading: 'Actions needed',
      asc: ['Charlie', 'Echo', 'Bravo', 'Alpha', 'Delta'],
      ascTexts: ['23', '25', '40', '100', '—'],
      desc: ['Alpha', 'Bravo', 'Echo', 'Charlie', 'Delta'],
      descTexts: ['100', '40', '25', '23', '—'],
    },
    {
      col: 'total',
      heading: 'Total',
      asc: ['Echo', 'Bravo', 'Charlie', 'Alpha', 'Delta'],
      ascTexts: ['+9.8k', '+37.6k', '+38.2k', '+67k', '—'],
      desc: ['Alpha', 'Charlie', 'Bravo', 'Echo', 'Delta'],
      descTexts: ['+67k', '+38.2k', '+37.6k', '+9.8k', '—'],
    },
  ];

  const setup = () => {
    const fixture = renderFixture(rows, { currentXp: 0, targetXp: 1000 });
    fixture.componentInstance.prices.set(prices);
    fixture.detectChanges();
    return fixture;
  };

  /** The displayed text of the sorted column's own cell in every row, in row order. */
  const cellTexts = (el: HTMLElement, heading: string) => {
    const heads = [...el.querySelectorAll('thead th')];
    const index = heads.findIndex(
      (th) => th.querySelector('button')?.textContent?.trim() === heading,
    );
    expect(index, `a heading named ${heading}`).toBeGreaterThanOrEqual(0);
    return [...el.querySelectorAll('tbody tr')].map((tr) =>
      tr.children[index].textContent?.replace(/\s+/g, ' ').trim(),
    );
  };

  for (const { col, heading, asc, ascTexts, desc, descTexts } of cases) {
    it(`sorts ${col} both ways, with a row that has no value last in either direction`, () => {
      const fixture = setup();
      const el = fixture.nativeElement as HTMLElement;
      const table = fixture.componentInstance;
      // Level is the column the table starts sorted by, so a first click would flip it.
      table.sortCol.set(col);
      table.sortAsc.set(true);
      fixture.detectChanges();
      expect(table.ariaSort(col)).toBe('ascending');
      expect(namesOf(el), `${col} ascending`).toEqual(asc);
      expect(cellTexts(el, heading), `${col} ascending cells`).toEqual(ascTexts);
      table.sortBy(col);
      fixture.detectChanges();
      expect(table.ariaSort(col)).toBe('descending');
      expect(namesOf(el), `${col} descending`).toEqual(desc);
      expect(cellTexts(el, heading), `${col} descending cells`).toEqual(descTexts);
    });
  }

  it('has a case for every sortable column heading', () => {
    const fixture = setup();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelectorAll('thead th button').length).toBe(cases.length);
  });

  it('puts methods with no note at the end when sorting Notes ascending, as every other column does', () => {
    const fixture = renderFixture([
      { name: 'No note', category: 'A', levelRequired: 1, experience: 1 },
      { name: 'Empty note', category: 'A', levelRequired: 2, experience: 1, notes: '' },
      { name: 'Z note', category: 'A', levelRequired: 3, experience: 1, notes: 'zzz' },
      { name: 'A note', category: 'A', levelRequired: 4, experience: 1, notes: 'aaa' },
    ]);
    const el = fixture.nativeElement as HTMLElement;
    fixture.componentInstance.sortBy('notes');
    fixture.detectChanges();
    expect(namesOf(el)).toEqual(['A note', 'Z note', 'No note', 'Empty note']);
    fixture.componentInstance.sortBy('notes');
    fixture.detectChanges();
    expect(namesOf(el)).toEqual(['Z note', 'A note', 'No note', 'Empty note']);
  });
});

describe('SkillActionsTable an ingredient with no item id', () => {
  const rows: SkillAction[] = [
    {
      name: 'Priced',
      category: 'Potion',
      levelRequired: 1,
      experience: 10,
      outputItemId: 20,
      ingredients: [{ name: 'Herb', itemId: 1, quantity: 2 }],
    },
    {
      name: 'No id',
      category: 'Potion',
      levelRequired: 2,
      experience: 10,
      outputItemId: 20,
      ingredients: [
        { name: 'Herb', itemId: 1, quantity: 1 },
        { name: 'Rogue purse', quantity: 1 },
      ],
    },
    {
      name: 'No id, no output',
      category: 'Potion',
      levelRequired: 3,
      experience: 10,
      ingredients: [
        { name: 'Herb', itemId: 1, quantity: 1 },
        { name: 'Slime', quantity: 1 },
      ],
    },
  ];

  const setup = () => {
    const fixture = renderFixture(rows, { currentXp: 0, targetXp: 1000 }, 'herblore');
    fixture.componentInstance.prices.set({ 1: 100, 20: 1000 });
    fixture.detectChanges();
    return fixture;
  };

  it('has no material cost, profit, GP/XP or Total, not a free ingredient', () => {
    const table = setup().componentInstance;
    const [priced, noId, noOutput] = table.actions();
    expect(table.getMatCost(priced)).toBe(200);
    expect(table.getProfit(priced)).toBe(780);
    for (const row of [noId, noOutput]) {
      expect(table.getMatCost(row), row.name).toBeNull();
      expect(table.getProfit(row), row.name).toBeNull();
      expect(table.getGpPerXp(row), row.name).toBeNull();
      expect(table.getTotal(row), row.name).toBeNull();
    }
  });

  it('shows a dash in each of those cells and still shows the rows with every price', () => {
    const el = setup().nativeElement as HTMLElement;
    expect(columnTexts(el, 'Mat cost')).toEqual(['200', '—', '—']);
    expect(columnTexts(el, 'Profit')).toEqual(['+780', '—', '—']);
    expect(columnTexts(el, 'GP/XP')).toEqual(['+78.0', '—', '—']);
    expect(columnTexts(el, 'Total')).toEqual(['+78k', '—', '—']);
  });
});
