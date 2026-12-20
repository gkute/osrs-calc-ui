import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient, withXhr } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter, Router } from '@angular/router';

import { Home } from './home';
import { PlayerStateService } from '../../core/services/player-state.service';
import { HiscoreEntry } from '../../core/models/osrs.models';

describe('Home', () => {
  let component: Home;
  let fixture: ComponentFixture<Home>;
  let navigateByUrl: ReturnType<typeof vi.spyOn>;

  const entry = (skillName: string): HiscoreEntry => ({
    skillName,
    rank: 1000,
    level: 50,
    experience: 101_333,
  });

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Home],
      providers: [provideRouter([]), provideHttpClient(withXhr()), provideHttpClientTesting()],
    }).compileComponents();

    navigateByUrl = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    fixture = TestBed.createComponent(Home);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  const renderCards = async (...entries: HiscoreEntry[]) => {
    TestBed.inject(PlayerStateService).setPlayer('Test', entries);
    fixture.detectChanges();
    await fixture.whenStable();
    const cards = Array.from<HTMLElement>(fixture.nativeElement.querySelectorAll('.skill-card'));
    return (name: string) => cards.find((c) => c.textContent?.includes(name))!;
  };

  it('links a calculator card to its page, carrying the player state in the query params', async () => {
    const byName = await renderCards(entry('Mining'));
    const mining = byName('Mining') as HTMLAnchorElement;
    expect(mining.tagName).toBe('A');
    expect(mining.getAttribute('href')).toBe('/skills/mining?level=50&xp=101333&rank=1000');
    expect(mining.classList).toContain('skill-card--interactive');
    // Native links need no role, tabindex or key handlers to be keyboard accessible.
    expect(mining.hasAttribute('role')).toBe(false);
    expect(mining.hasAttribute('tabindex')).toBe(false);
  });

  it('carries rank=-1 in the link for an unranked skill', async () => {
    const byName = await renderCards({ ...entry('Mining'), rank: -1 });
    const mining = byName('Mining') as HTMLAnchorElement;
    expect(mining.getAttribute('href')).toContain('rank=-1');
  });

  it('navigates when a calculator card is activated', async () => {
    const byName = await renderCards(entry('Mining'));
    byName('Mining').click();
    expect(navigateByUrl).toHaveBeenCalledTimes(1);
    expect(navigateByUrl.mock.calls[0][0].toString()).toBe(
      '/skills/mining?level=50&xp=101333&rank=1000',
    );
  });

  it('links Attack, Defence, Strength, Hitpoints, Ranged and Slayer to the XP calculator with the level and XP', async () => {
    const names = ['Attack', 'Defence', 'Strength', 'Hitpoints', 'Ranged', 'Slayer'];
    const byName = await renderCards(...names.map(entry));
    for (const name of names) {
      const card = byName(name) as HTMLAnchorElement;
      expect(card.tagName, name).toBe('A');
      expect(card.getAttribute('href'), name).toBe(
        `/xp-calculator?skill=${name.toLowerCase()}&level=50&xp=101333`,
      );
      expect(card.classList).toContain('skill-card--interactive');
      expect(card.hasAttribute('role')).toBe(false);
      expect(card.hasAttribute('tabindex')).toBe(false);
    }
  });

  it('navigates to the XP calculator when a combat skill card is activated', async () => {
    const byName = await renderCards(entry('Slayer'));
    byName('Slayer').click();
    expect(navigateByUrl).toHaveBeenCalledTimes(1);
    expect(navigateByUrl.mock.calls[0][0].toString()).toBe(
      '/xp-calculator?skill=slayer&level=50&xp=101333',
    );
  });

  it('keeps Overall as a non-interactive summary card', async () => {
    const byName = await renderCards(entry('Overall'), entry('Mining'));
    const overall = byName('Overall');
    expect(overall.tagName).toBe('DIV');
    expect(overall.classList).not.toContain('skill-card--interactive');
    expect(overall.hasAttribute('href')).toBe(false);
    expect(overall.hasAttribute('role')).toBe(false);
    expect(overall.hasAttribute('tabindex')).toBe(false);
    overall.click();
    expect(navigateByUrl).not.toHaveBeenCalled();
    expect(fixture.nativeElement.querySelectorAll('div.skill-card').length).toBe(1);
  });

  it('shows the loaded level on the matching calculator card', async () => {
    await renderCards(entry('Mining'));
    const card = fixture.nativeElement.querySelector('a.calc-card[href="/skills/mining"]');
    expect(card.textContent).toContain('Lv 50');
    const other = fixture.nativeElement.querySelector('a.calc-card[href="/skills/fishing"]');
    expect(other.textContent).not.toContain('Lv');
  });
});

describe('Home lookup states', () => {
  let fixture: ComponentFixture<Home>;
  let http: HttpTestingController;
  let el: HTMLElement;

  const submit = async (name: string) => {
    const input = el.querySelector<HTMLInputElement>('#playerName')!;
    input.value = name;
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    await fixture.whenStable();
    el.querySelector('form')!.dispatchEvent(new Event('submit'));
    fixture.detectChanges();
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Home],
      providers: [provideRouter([]), provideHttpClient(withXhr()), provideHttpClientTesting()],
    }).compileComponents();
    TestBed.inject(PlayerStateService).clear();
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(Home);
    el = fixture.nativeElement;
    await fixture.whenStable();
  });

  it('announces the loading state through the status region and disables the form', async () => {
    await submit('Zezima');
    http.expectOne((r) => r.url.endsWith('/player/Zezima'));
    await fixture.whenStable();
    expect(el.querySelector('.lookup-card__status')?.textContent).toContain('Looking up Zezima');
    expect(el.querySelector('.lookup-card__status')?.getAttribute('role')).toBe('status');
    expect(el.querySelector<HTMLButtonElement>('form button')?.disabled).toBe(true);
  });

  it('shows a not-found message as an alert, naming the player', async () => {
    await submit('Nobody');
    http
      .expectOne((r) => r.url.endsWith('/player/Nobody'))
      .flush('nope', { status: 404, statusText: 'Not Found' });
    fixture.detectChanges();
    const alert = el.querySelector('[role="alert"]')!;
    expect(alert.textContent).toContain('No player called "Nobody" was found');
    expect(el.querySelector('#playerName')?.getAttribute('aria-invalid')).toBe('true');
    expect(el.querySelector('#playerName')?.getAttribute('aria-describedby')).toBe('lookup-error');
  });

  it('treats a 200 reply with no skills as player not found, not as "Loaded 0 skills"', async () => {
    const state = TestBed.inject(PlayerStateService);
    await submit('Empty');
    http.expectOne((r) => r.url.endsWith('/player/Empty')).flush([]);
    fixture.detectChanges();
    expect(el.querySelector('[role="alert"]')?.textContent).toContain(
      'No player called "Empty" was found',
    );
    expect(el.querySelector('.lookup-card__status')?.textContent).not.toContain('Loaded');
    expect(el.querySelector('#playerName')?.getAttribute('aria-invalid')).toBe('true');
    expect(el.querySelector<HTMLButtonElement>('form button')?.disabled).toBe(false);
    expect(state.skills()).toEqual([]);
  });

  it('keeps the player already loaded when a later reply has no skills', async () => {
    const state = TestBed.inject(PlayerStateService);
    state.setPlayer('Before', [{ skillName: 'Mining', rank: 1, level: 50, experience: 101333 }]);
    await submit('Empty');
    http.expectOne((r) => r.url.endsWith('/player/Empty')).flush([]);
    fixture.detectChanges();
    expect(state.playerName()).toBe('Before');
    expect(state.skills().length).toBe(1);
  });

  it('words an unreachable server and a server error differently from not found', async () => {
    await submit('Someone');
    http
      .expectOne((r) => r.url.endsWith('/player/Someone'))
      .error(new ProgressEvent('error'), { status: 0 });
    fixture.detectChanges();
    expect(el.querySelector('[role="alert"]')?.textContent).toContain('could not reach the server');

    await submit('Someone');
    http
      .expectOne((r) => r.url.endsWith('/player/Someone'))
      .flush('boom', { status: 503, statusText: 'Unavailable' });
    fixture.detectChanges();
    const text = el.querySelector('[role="alert"]')?.textContent ?? '';
    expect(text).toContain('lookup service had a problem');
    expect(text).not.toContain('No player called');
  });

  it('starts the stats panel closed on a phone-width screen and open otherwise', async () => {
    const original = window.matchMedia;
    try {
      for (const [matches, open] of [
        [false, false],
        [true, true],
      ] as const) {
        window.matchMedia = vi.fn().mockReturnValue({ matches }) as never;
        TestBed.inject(PlayerStateService).setPlayer('Test', [
          { skillName: 'Overall', rank: 1, level: 500, experience: 1 },
          { skillName: 'Mining', rank: 1, level: 50, experience: 101_333 },
        ]);
        const phone = TestBed.createComponent(Home);
        phone.detectChanges();
        await phone.whenStable();
        phone.detectChanges();
        const panel = phone.nativeElement.querySelector('details.stats') as HTMLDetailsElement;
        expect(panel.open).toBe(open);
        expect(panel.querySelector(':scope > summary')?.textContent).toContain('Total level 500');
      }
    } finally {
      window.matchMedia = original;
    }
  });

  it('shows the stats panel and announces success after a lookup', async () => {
    await submit('Zezima');
    http
      .expectOne((r) => r.url.endsWith('/player/Zezima'))
      .flush([
        { skillName: 'Overall', rank: 1, level: 2277, experience: 5_000_000_000 },
        { skillName: 'Mining', rank: 5, level: 99, experience: 13_034_431 },
        { skillName: 'Slayer', rank: 6, level: 90, experience: 5_346_332 },
      ]);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(el.querySelector('.lookup-card__status')?.textContent).toContain('Loaded 3 skills');
    expect(el.querySelector('.stats h2')?.textContent).toContain("Zezima's stats");
    expect(el.querySelector('[role="alert"]')).toBeNull();
    expect(el.querySelectorAll('.skill-grid a.skill-card').length).toBe(2);
  });
});

describe('Home content', () => {
  let el: HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Home],
      providers: [provideRouter([])],
    }).compileComponents();
    const fixture = TestBed.createComponent(Home);
    await fixture.whenStable();
    el = fixture.nativeElement;
  });

  it('has one h1 and a labelled lookup field', () => {
    expect(el.querySelectorAll('h1').length).toBe(1);
    expect(el.querySelector('label[for="playerName"]')).toBeTruthy();
    expect(el.querySelector('input#playerName')).toBeTruthy();
  });

  it('links to all 18 calculators with real hrefs and the method count from the summary', () => {
    const cards = el.querySelectorAll('a.link-card[href^="/skills/"]');
    expect(cards.length).toBe(18);
    expect(el.querySelector('a.link-card[href="/skills/mining"]')?.textContent).toContain(
      '41 methods, levels 1 to 92',
    );
  });

  it('shows no level range on the prayer card, whose level column is not a skill level', () => {
    const prayer = el.querySelector('a.link-card[href="/skills/prayer"]')?.textContent ?? '';
    expect(prayer).toMatch(/\d+ methods/);
    expect(prayer).not.toMatch(/levels? \d/);
  });

  it('explains how it works, where the data comes from and the non-affiliation', () => {
    const text = el.textContent?.replace(/\s+/g, ' ') ?? '';
    expect(text).toContain('How it works');
    expect(text).toContain('Where the data comes from');
    expect(text).toContain('not affiliated with or endorsed by Jagex');
  });

  it('puts the ad slot after the "How it works" section, not straight after the calculator grid', () => {
    const slot = el.querySelector('app-ad-slot')!;
    const how = el.querySelector('section.how')!;
    const grid = el.querySelector('section.calculators')!;
    expect(how.compareDocumentPosition(slot) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(grid.nextElementSibling).not.toBe(slot);
    expect(grid.nextElementSibling).toBe(how);
  });

  it('keeps the lookup status line out of the visible layout', () => {
    const status = el.querySelector('.lookup-card [role="status"]')!;
    expect(status.classList).toContain('visually-hidden');
  });
});
