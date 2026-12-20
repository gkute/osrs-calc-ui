import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { dataUpdatedDate } from '../../../core/data/site-nav';
import { priceAfterTax } from '../../../core/pricing/ge-tax';
import { Faq } from './faq';

describe('Faq', () => {
  let text: string;
  let el: HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Faq],
      providers: [provideRouter([])],
    }).compileComponents();
    const fixture = TestBed.createComponent(Faq);
    await fixture.whenStable();
    el = fixture.nativeElement;
    text = el.textContent?.replace(/\s+/g, ' ') ?? '';
  });

  it('has one h1 and a question summary for every entry', () => {
    expect(el.querySelectorAll('h1').length).toBe(1);
    expect(el.querySelectorAll('details').length).toBeGreaterThanOrEqual(8);
    for (const d of Array.from(el.querySelectorAll('details'))) {
      expect(d.querySelector('summary')?.textContent?.trim().endsWith('?')).toBe(true);
    }
  });

  it('describes the price tax adjustment with the numbers the table code uses', () => {
    expect(text).toContain(
      'subtracts 2% of the price, rounded down, when the price is 100 gp or more',
    );
    expect(text).toContain('1 gp when it is lower');
    // And the behaviour it describes is what the shared function does.
    expect(priceAfterTax(150)).toBe(147);
    expect(priceAfterTax(50)).toBe(49);
  });

  it('quotes the level cap and XP cap from the XP table constants', () => {
    expect(text).toContain('level 127');
    expect(text).toContain('200,000,000 XP cap');
  });

  it('shows when the bundled data was refreshed and links to the policy and calculators', () => {
    expect(text).toContain(`last refreshed on ${dataUpdatedDate}`);
    const hrefs = Array.from(el.querySelectorAll('a')).map((a) => a.getAttribute('href'));
    expect(hrefs).toEqual(
      expect.arrayContaining(['/privacy', '/skills', '/xp-calculator', '/xp-table']),
    );
  });

  it('says quest-locked and above-level methods stay listed, and not that they are held back', () => {
    const answer = Array.from(el.querySelectorAll('details'))
      .find((d) => d.querySelector('summary')?.textContent?.includes('missing from the table'))
      ?.querySelector('p')
      ?.textContent?.replace(/\s+/g, ' ');
    expect(answer).toContain('stays in the table, marked with a lock');
    expect(answer).toContain('above your current level stays in the table too, dimmed');
    expect(text).not.toContain('held back');
  });

  it('describes Total as the gain or cost of one action times the actions needed', () => {
    expect(text).toContain(
      'Total multiplies the gain or cost of one action (its profit, its output value, or its material cost as a negative number) by the number of actions needed.',
    );
    expect(text).not.toContain('Total multiplies GP per XP');
  });

  it('says a missing price, or a material with no item, shows a dash', () => {
    expect(text).toContain('Where a price is missing, the cell shows a dash instead of a guess.');
    expect(text).toContain('a material that has no item in the data');
  });

  it('states the non-affiliation line', () => {
    expect(text).toContain(
      'Old School RuneScape is a trademark of Jagex Ltd. This is a fan-made tool, not affiliated with or endorsed by Jagex.',
    );
  });
});
