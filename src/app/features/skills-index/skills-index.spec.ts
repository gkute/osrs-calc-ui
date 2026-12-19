import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { SkillsIndex } from './skills-index';

describe('SkillsIndex', () => {
  it('renders one h1, a card link for each of the 18 calculators and links for the other skills', async () => {
    await TestBed.configureTestingModule({
      imports: [SkillsIndex],
      providers: [provideRouter([])],
    }).compileComponents();
    const fixture = TestBed.createComponent(SkillsIndex);
    await fixture.whenStable();
    const el: HTMLElement = fixture.nativeElement;
    expect(el.querySelectorAll('h1').length).toBe(1);
    const cards = el.querySelectorAll('a.link-card[href^="/skills/"]');
    expect(cards.length).toBe(18);
    expect(cards[0].textContent).toContain('Agility calculator');
    expect(cards[0].textContent).toMatch(/23 methods, levels 1 to 92/);
    const prayer = el.querySelector('a.link-card[href="/skills/prayer"]')?.textContent ?? '';
    expect(prayer).toMatch(/48 methods/);
    expect(prayer).not.toMatch(/levels? \d/);
    const others = Array.from(el.querySelectorAll('a[href^="/xp-calculator?skill="]')).map((a) =>
      a.getAttribute('href'),
    );
    expect(others).toEqual([
      '/xp-calculator?skill=attack',
      '/xp-calculator?skill=defence',
      '/xp-calculator?skill=strength',
      '/xp-calculator?skill=hitpoints',
      '/xp-calculator?skill=ranged',
      '/xp-calculator?skill=slayer',
    ]);
  });
});
