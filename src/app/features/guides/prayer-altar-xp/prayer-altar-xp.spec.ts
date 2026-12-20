import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { loadSkillSnapshot } from '../../../core/data/skill-snapshot.loader';
import { SkillSnapshotStore } from '../../../core/services/skill-snapshot.store';
import { PrayerAltarXp } from './prayer-altar-xp';

describe('PrayerAltarXp', () => {
  async function render(seed = true) {
    await TestBed.configureTestingModule({
      imports: [PrayerAltarXp],
      providers: [provideRouter([])],
    }).compileComponents();
    const snapshot = (await loadSkillSnapshot('prayer'))!;
    if (seed) TestBed.inject(SkillSnapshotStore).set(snapshot);
    const fixture = TestBed.createComponent(PrayerAltarXp);
    await fixture.whenStable();
    return { el: fixture.nativeElement as HTMLElement, snapshot };
  }

  it('lists every bone and ash, and no ensouled head, with XP multiplied by each multiplier', async () => {
    const { el, snapshot } = await render();
    const names = Array.from(el.querySelectorAll('tbody th')).map((th) => th.textContent?.trim());
    const expected = snapshot.actions.filter((a) => a.category !== 'Ensouled Head');
    expect([...names].sort()).toEqual(expected.map((a) => a.name).sort());
    expect(el.textContent).toContain(`${snapshot.actions.length - expected.length} ensouled heads`);

    const bones = Array.from(el.querySelectorAll('tbody tr')).find(
      (tr) => tr.querySelector('th')?.textContent?.trim() === 'Bones',
    )!;
    const cells = Array.from(bones.querySelectorAll('td')).map((td) => td.textContent?.trim());
    // level, base XP, then one column per distinct multiplier (x1, x3, x3.5, x4)
    expect(cells).toEqual(['1', '4.5', '4.5', '13.5', '15.75', '18']);
  });

  it('has a column per distinct multiplier and names which options share it', async () => {
    const { el, snapshot } = await render();
    const headers = Array.from(el.querySelector('thead')!.querySelectorAll('th')).map((th) =>
      th.textContent?.trim(),
    );
    expect(headers).toEqual(['Item', 'Level', 'Base XP', '×1', '×3', '×3.5', '×4']);
    const options = snapshot.prayerBonuses!;
    expect(el.querySelectorAll('.prose ul li').length).toBe(options.length);
    expect(el.textContent?.replace(/\s+/g, ' ')).toContain(
      '×3.5 covers Lit gilded altar (2 burners) and Chaos altar (Wilderness)',
    );
  });

  it('names the calculator column by its heading, "Actions needed"', async () => {
    const { el } = await render();
    const text = el.textContent?.replace(/\s+/g, ' ');
    expect(text).toContain('read the Actions needed column');
    expect(text).not.toContain('Actions Needed');
  });

  it('has one h1 and labelled tables', async () => {
    const { el } = await render();
    expect(el.querySelectorAll('h1').length).toBe(1);
    expect(el.querySelectorAll('table caption').length).toBe(2);
  });

  it('shows a message instead of empty tables when the data is missing', async () => {
    const { el } = await render(false);
    expect(el.querySelector('table')).toBeNull();
    expect(el.querySelector('.notice')?.textContent).toContain('could not be loaded');
  });
});
