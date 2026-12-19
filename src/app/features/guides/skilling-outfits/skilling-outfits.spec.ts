import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { outfitSlugs } from '../../../core/data/skills';
import { loadSkillSnapshot } from '../../../core/data/skill-snapshot.loader';
import { SkillSnapshotStore } from '../../../core/services/skill-snapshot.store';
import { SkillingOutfits, toEntry } from './skilling-outfits';

describe('SkillingOutfits guide', () => {
  async function render(seed = true) {
    await TestBed.configureTestingModule({
      imports: [SkillingOutfits],
      providers: [provideRouter([])],
    }).compileComponents();
    const store = TestBed.inject(SkillSnapshotStore);
    if (seed) for (const slug of outfitSlugs) store.set((await loadSkillSnapshot(slug))!);
    const fixture = TestBed.createComponent(SkillingOutfits);
    await fixture.whenStable();
    return fixture.nativeElement as HTMLElement;
  }

  it('shows every outfit with its pieces, the set bonus and the total', async () => {
    const el = await render();
    expect(el.querySelectorAll('h1').length).toBe(1);
    const glance = el.querySelectorAll('table')[0].querySelectorAll('tbody tr');
    expect(glance.length).toBe(4);
    const mining = Array.from(glance).find((tr) => tr.textContent?.includes('Prospector'))!;
    const cells = Array.from(mining.querySelectorAll('td')).map((td) => td.textContent?.trim());
    expect(cells).toEqual(['Prospector', '4', '0.5%', '2.5%']);
    expect(el.textContent).toContain('Prospector helmet');
  });

  it('describes the goldsmith gauntlets from the data note rather than as an outfit', async () => {
    const el = await render();
    const text = el.textContent?.replace(/\s+/g, ' ');
    expect(text).toContain('goldsmith gauntlets');
    expect(text).toContain('Gold bars: 22.5');
    expect(text).toContain('Gold bar method only');
  });

  it('totals pieces plus set bonus without float noise', () => {
    const entry = toEntry('mining', {
      outfitName: 'Prospector',
      pieces: [
        { name: 'a', bonusPercent: 0.4 },
        { name: 'b', bonusPercent: 0.8 },
        { name: 'c', bonusPercent: 0.6 },
        { name: 'd', bonusPercent: 0.2 },
      ],
      fullSetBonusPercent: 0.5,
    });
    expect(entry.total).toBe(2.5);
    expect(entry.isGauntlets).toBe(false);
  });

  it('shows a message when no outfit data is loaded', async () => {
    const el = await render(false);
    expect(el.querySelector('table')).toBeNull();
    expect(el.querySelector('.notice')).toBeTruthy();
  });
});
