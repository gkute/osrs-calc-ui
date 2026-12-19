import { TestBed } from '@angular/core/testing';
import { FarmingPatch } from '../../../../core/models/osrs.models';
import { PatchGroupTable } from './patch-group-table';

const patch = (over: Partial<FarmingPatch>): FarmingPatch => ({
  location: 'Somewhere',
  patchType: 'Herb',
  farmingLevelRequired: 10,
  patchCount: 1,
  ...over,
});

function render(inputs: Record<string, unknown>): HTMLElement {
  const fixture = TestBed.createComponent(PatchGroupTable);
  for (const [name, value] of Object.entries(inputs)) fixture.componentRef.setInput(name, value);
  fixture.detectChanges();
  return fixture.nativeElement as HTMLElement;
}

describe('PatchGroupTable', () => {
  it('lists each location with a visible Yes or No for access, and counts the accessible ones', () => {
    const el = render({
      title: 'Herb patches',
      patches: [
        patch({ location: 'Open one' }),
        patch({ location: 'Locked one', farmingLevelRequired: 80 }),
      ],
      farmingLevel: 30,
    });
    expect(el.querySelector('h3')?.textContent).toContain('1 of 2 patches accessible');
    const rows = [...el.querySelectorAll('tbody tr')];
    expect(rows.map((r) => r.querySelector('th')?.textContent?.trim())).toEqual([
      'Open one',
      'Locked one',
    ]);
    expect(rows[0].textContent).toContain('Yes');
    expect(rows[1].textContent).toContain('No');
    expect(rows[1].classList).toContain('row-locked');
    expect(el.querySelector('[style]')).toBeNull();
  });

  it('makes the scroller a labelled, focusable region named after the table', () => {
    const el = render({ title: 'Herb patches', patches: [patch({})], farmingLevel: 30 });
    const scroller = el.querySelector('.table-scroll')!;
    expect(scroller.getAttribute('role')).toBe('region');
    expect(scroller.getAttribute('aria-label')).toBe('Herb patches');
    expect(scroller.getAttribute('tabindex')).toBe('0');
  });

  it('shows the Type column only when asked, and unlocks a quest patch once the quest is ticked', () => {
    const quest = patch({ questRequired: 'Some Quest', patchType: 'Special' });
    const plain = render({ title: 'T', patches: [quest], farmingLevel: 99 });
    expect(plain.querySelectorAll('thead th').length).toBe(5);
    expect(plain.querySelector('tbody')?.textContent).toContain('No');

    const typed = render({
      title: 'T',
      patches: [quest],
      farmingLevel: 99,
      showType: true,
      completedQuests: new Set(['Some Quest']),
    });
    expect(typed.querySelectorAll('thead th').length).toBe(6);
    expect(typed.querySelector('tbody')?.textContent).toContain('Special');
    expect(typed.querySelector('tbody')?.textContent).toContain('Yes');
  });

  it('counts patches, not locations, when a location holds several', () => {
    const el = render({
      title: 'Hardwood patches',
      patches: [
        patch({ location: 'Fossil Island (x3)', patchType: 'Hardwood', patchCount: 3 }),
        patch({ location: 'Varlamore', patchType: 'Hardwood', farmingLevelRequired: 80 }),
        patch({ location: "Angler's Retreat", patchType: 'Hardwood' }),
      ],
      farmingLevel: 30,
    });
    // Three locations, five patches; the Varlamore one is locked, so 4 of 5 are usable.
    expect(el.querySelector('h3')?.textContent).toContain('4 of 5 patches accessible');
  });

  it('renders every row when one location appears twice with different patch types', () => {
    const el = render({
      title: 'Special patches',
      showType: true,
      patches: [
        patch({ location: 'Farming Guild', patchType: 'Celastrus' }),
        patch({ location: 'Farming Guild', patchType: 'Redwood' }),
      ],
      farmingLevel: 99,
    });
    const types = [...el.querySelectorAll('tbody tr')].map((r) =>
      r.querySelectorAll('td')[0]?.textContent?.trim(),
    );
    expect(types).toEqual(['Celastrus', 'Redwood']);
  });
});
