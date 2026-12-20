import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { loadSkillSnapshot } from '../../../core/data/skill-snapshot.loader';
import { SkillSnapshotStore } from '../../../core/services/skill-snapshot.store';
import { FarmingPatches } from './farming-patches';

describe('FarmingPatches guide', () => {
  async function render(seed = true) {
    await TestBed.configureTestingModule({
      imports: [FarmingPatches],
      providers: [provideRouter([])],
    }).compileComponents();
    const snapshot = (await loadSkillSnapshot('farming'))!;
    if (seed) TestBed.inject(SkillSnapshotStore).set(snapshot);
    const fixture = TestBed.createComponent(FarmingPatches);
    await fixture.whenStable();
    return { el: fixture.nativeElement as HTMLElement, snapshot };
  }

  it('renders a table per patch type with one row per location, plus the crops table', async () => {
    const { el, snapshot } = await render();
    const patches = snapshot.farmingPatches!;
    const tables = el.querySelectorAll('table');
    expect(tables.length).toBe(6);
    const rowCounts = Array.from(tables).map((t) => t.querySelectorAll('tbody tr').length);
    expect(rowCounts).toEqual([
      patches.treePatches.length,
      patches.fruitTreePatches.length,
      patches.herbPatches.length,
      patches.hardwoodPatches.length,
      patches.specialPatches.length,
      snapshot.actions.length,
    ]);
  });

  it('shows quest and other-skill requirements, and "None" when there is none', async () => {
    const { el } = await render();
    expect(el.textContent).toContain('Children of the Sun');
    const lumbridge = Array.from(el.querySelectorAll('tbody tr')).find((tr) =>
      tr.textContent?.includes('Lumbridge'),
    )!;
    expect(lumbridge.textContent).toContain('None');
  });

  it('counts the locations that name a quest in the intro', async () => {
    const { el, snapshot } = await render();
    const all = Object.values(snapshot.farmingPatches!).flat();
    const withQuest = all.filter((p) => p.questRequired).length;
    const intro = el.querySelector('.prose')?.textContent?.replace(/\s+/g, ' ');
    expect(intro).toContain(`The data lists ${all.length} locations`);
    expect(intro).toContain(`${withQuest} of the locations name a quest`);
  });

  it('counts locations per patch type, not patches, and states the patch total separately', async () => {
    const { el, snapshot } = await render();
    const p = snapshot.farmingPatches!;
    // Hardwood: 3 locations that hold 5 patches between them.
    expect(p.hardwoodPatches.length).toBe(3);
    expect(p.hardwoodPatches.reduce((n, x) => n + x.patchCount, 0)).toBe(5);
    const intro = el.querySelector('.prose')?.textContent?.replace(/\s+/g, ' ');
    expect(intro).toContain(
      `${p.treePatches.length} tree, ${p.fruitTreePatches.length} fruit tree, ${p.herbPatches.length} herb, 3 hardwood and ${p.specialPatches.length} special.`,
    );
    expect(intro).not.toContain('3 hardwood patches');
    const total = Object.values(p)
      .flat()
      .reduce((n, x) => n + x.patchCount, 0);
    expect(intro).toContain(
      `One location holds more than one patch, so the Patches columns add up to ${total}.`,
    );
    expect(intro).not.toContain('Some locations');
  });

  it('names the number of multi-patch locations when there are several', async () => {
    await TestBed.configureTestingModule({
      imports: [FarmingPatches],
      providers: [provideRouter([])],
    }).compileComponents();
    const snapshot = (await loadSkillSnapshot('farming'))!;
    const p = snapshot.farmingPatches!;
    const two = (list: { patchCount: number }[]) =>
      list.map((x, i) => ({ ...x, patchCount: i < 2 ? 2 : 1 }));
    TestBed.inject(SkillSnapshotStore).set({
      ...snapshot,
      farmingPatches: {
        ...p,
        treePatches: two(p.treePatches) as typeof p.treePatches,
        hardwoodPatches: p.hardwoodPatches.map((x) => ({
          ...x,
          patchCount: 1,
        })) as typeof p.hardwoodPatches,
        fruitTreePatches: p.fruitTreePatches.map((x) => ({
          ...x,
          patchCount: 1,
        })) as typeof p.fruitTreePatches,
        herbPatches: p.herbPatches.map((x) => ({
          ...x,
          patchCount: 1,
        })) as typeof p.herbPatches,
        specialPatches: p.specialPatches.map((x) => ({
          ...x,
          patchCount: 1,
        })) as typeof p.specialPatches,
      },
    });
    const fixture = TestBed.createComponent(FarmingPatches);
    await fixture.whenStable();
    const intro = (fixture.nativeElement as HTMLElement)
      .querySelector('.prose')
      ?.textContent?.replace(/\s+/g, ' ');
    const fp = TestBed.inject(SkillSnapshotStore).get('farming')!.farmingPatches!;
    const total = Object.values(fp)
      .flat()
      .reduce((n, x) => n + x.patchCount, 0);
    expect(intro).toContain(
      `2 locations hold more than one patch, so the Patches columns add up to ${total}.`,
    );
    expect(intro).not.toContain('One location holds');
  });

  it('leaves the patch total out when every location holds one patch', async () => {
    await TestBed.configureTestingModule({
      imports: [FarmingPatches],
      providers: [provideRouter([])],
    }).compileComponents();
    const snapshot = (await loadSkillSnapshot('farming'))!;
    const flat = (list: { patchCount: number }[]) => list.map((x) => ({ ...x, patchCount: 1 }));
    const p = snapshot.farmingPatches!;
    TestBed.inject(SkillSnapshotStore).set({
      ...snapshot,
      farmingPatches: {
        treePatches: flat(p.treePatches) as typeof p.treePatches,
        fruitTreePatches: flat(p.fruitTreePatches) as typeof p.fruitTreePatches,
        herbPatches: flat(p.herbPatches) as typeof p.herbPatches,
        hardwoodPatches: flat(p.hardwoodPatches) as typeof p.hardwoodPatches,
        specialPatches: flat(p.specialPatches) as typeof p.specialPatches,
      },
    });
    const fixture = TestBed.createComponent(FarmingPatches);
    await fixture.whenStable();
    const intro = (fixture.nativeElement as HTMLElement).querySelector('.prose')?.textContent;
    expect(intro).not.toContain('Patches columns add up');
    expect(intro).not.toContain('more than one patch');
  });

  it('has one h1 and shows a message when the data is missing', async () => {
    const { el } = await render(false);
    expect(el.querySelectorAll('h1').length).toBe(1);
    expect(el.querySelector('table')).toBeNull();
    expect(el.querySelector('.notice')).toBeTruthy();
  });
});
