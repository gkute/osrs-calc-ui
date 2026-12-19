import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { MAX_VIRTUAL_LEVEL, getXpForLevel } from '../../core/xp/xp-table';
import { XpTable } from './xp-table';

describe('XpTable', () => {
  let el: HTMLElement;
  let component: XpTable;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [XpTable],
      providers: [provideRouter([])],
    }).compileComponents();
    const fixture = TestBed.createComponent(XpTable);
    component = fixture.componentInstance;
    await fixture.whenStable();
    el = fixture.nativeElement;
  });

  it('renders one h1 and two tables with scoped headers', () => {
    expect(el.querySelectorAll('h1').length).toBe(1);
    expect(el.querySelectorAll('table').length).toBe(2);
    expect(el.querySelectorAll('thead th[scope="col"]').length).toBe(6);
  });

  it('lists levels 1 to 99, then the virtual levels up to the cap', () => {
    const rows = Array.from(el.querySelectorAll('tbody tr'));
    expect(rows.length).toBe(MAX_VIRTUAL_LEVEL);
    expect(rows[0].querySelector('th')?.textContent).toBe('1');
    expect(rows[98].querySelector('th')?.textContent).toBe('99');
    expect(rows[98].querySelectorAll('td')[0].textContent).toBe('13,034,431');
    expect(rows[MAX_VIRTUAL_LEVEL - 1].querySelectorAll('td')[0].textContent).toBe('200,000,000');
  });

  it('shows total XP and XP to the next level straight from the XP table', () => {
    const level2 = Array.from(el.querySelectorAll('tbody tr'))[1].querySelectorAll('td');
    expect(level2[0].textContent).toBe('83');
    expect(level2[1].textContent).toBe(
      (getXpForLevel(3) - getXpForLevel(2)).toLocaleString('en-US'),
    );
  });

  it('finds the first level holding half the XP of level 99', () => {
    expect(component.halfwayLevel).toBe(92);
    expect(getXpForLevel(92) * 2).toBeGreaterThanOrEqual(getXpForLevel(99));
    expect(getXpForLevel(91) * 2).toBeLessThan(getXpForLevel(99));
  });

  it('states the formula', () => {
    expect(el.querySelector('.formula')?.textContent).toContain('300');
  });

  it('labels the 200M row as the XP cap rather than a level, and says the row before it runs to the cap', () => {
    const rows = Array.from(el.querySelectorAll('tbody tr'));
    const last = rows[MAX_VIRTUAL_LEVEL - 1];
    expect(last.querySelector('th')?.textContent?.trim()).toBe('XP cap');
    expect(last.querySelectorAll('td')[1].textContent?.trim()).toBe('');
    const before = rows[MAX_VIRTUAL_LEVEL - 2];
    expect(before.querySelector('th')?.textContent?.trim()).toBe(String(MAX_VIRTUAL_LEVEL - 1));
    expect(before.querySelectorAll('td')[1].textContent?.trim()).toBe(
      `${(200_000_000 - getXpForLevel(MAX_VIRTUAL_LEVEL - 1)).toLocaleString('en-US')} (to the cap)`,
    );
    expect(el.querySelector('#virtual-levels')?.textContent).toContain('100 to 126');
  });
});
