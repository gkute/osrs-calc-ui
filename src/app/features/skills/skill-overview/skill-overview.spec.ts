import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { loadSkillSnapshot } from '../../../core/data/skill-snapshot.loader';
import { SkillSnapshotStore } from '../../../core/services/skill-snapshot.store';
import { SkillOverview } from './skill-overview';

describe('SkillOverview', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SkillOverview],
      providers: [provideRouter([])],
    }).compileComponents();
  });

  function render(slug: string) {
    const fixture = TestBed.createComponent(SkillOverview);
    fixture.componentRef.setInput('slug', slug);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  it('renders nothing when the skill has no snapshot in the store', () => {
    expect(render('mining').children.length).toBe(0);
  });

  it('states the snapshot method count and lists every category', async () => {
    const snapshot = (await loadSkillSnapshot('mining'))!;
    TestBed.inject(SkillSnapshotStore).set(snapshot);
    const el = render('mining');
    const firstParagraph = el.querySelector('h2 + p')?.textContent ?? '';
    expect(firstParagraph).toContain(`${snapshot.actions.length} training methods`);
    const categories = new Set(snapshot.actions.map((a) => a.category));
    const categoryItems = el.querySelectorAll('section[aria-labelledby="overview-categories"] li');
    expect(categoryItems.length).toBe(categories.size);
  });

  it('has a heading outline of one h2 with h3 and h4 below it, and links to the FAQ', async () => {
    TestBed.inject(SkillSnapshotStore).set((await loadSkillSnapshot('mining'))!);
    const el = render('mining');
    expect(el.querySelectorAll('h1').length).toBe(0);
    expect(el.querySelectorAll('h2').length).toBe(1);
    expect(el.querySelectorAll('h3').length).toBeGreaterThan(3);
    expect(el.querySelector('a[href="/faq"]')).toBeTruthy();
  });

  it('marks the shared how-it-works section as boilerplate', async () => {
    TestBed.inject(SkillSnapshotStore).set((await loadSkillSnapshot('mining'))!);
    const el = render('mining');
    expect(el.querySelectorAll('section[data-boilerplate]').length).toBe(1);
  });

  it('flags the level 99 FAQ entry, and only that one, as boilerplate', async () => {
    TestBed.inject(SkillSnapshotStore).set((await loadSkillSnapshot('mining'))!);
    const el = render('mining');
    const flagged = el.querySelectorAll('h4[data-boilerplate], p[data-boilerplate]');
    expect(flagged.length).toBe(2);
    expect(flagged[0].textContent).toContain('How much XP is needed for level 99 in Mining?');
    expect(flagged[1].textContent).toContain('13,034,431 XP in total');
    expect(el.querySelectorAll('h4').length).toBeGreaterThan(1);
  });

  it('shows the quest and outfit sections for Mining but not a quest section for Cooking', async () => {
    const store = TestBed.inject(SkillSnapshotStore);
    store.set((await loadSkillSnapshot('mining'))!);
    store.set((await loadSkillSnapshot('cooking'))!);
    const mining = render('mining');
    expect(mining.querySelector('#overview-quests')).toBeTruthy();
    expect(mining.querySelector('#overview-outfit')?.textContent).toContain('Prospector');
    expect(render('cooking').querySelector('#overview-quests')).toBeNull();
  });
});
