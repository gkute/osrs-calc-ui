import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { IconCacheService } from '../../../core/services/icon-cache.service';
import { PlayerStateService } from '../../../core/services/player-state.service';
import { SNAPSHOT_RELOAD_KEY } from '../../../core/services/skill-snapshot.resolver';
import { ThemeService } from '../../../core/services/theme.service';
import { Privacy, STORAGE_ITEMS } from './privacy';

describe('Privacy', () => {
  let el: HTMLElement;
  let text: string;

  beforeEach(async () => {
    localStorage.clear();
    await TestBed.configureTestingModule({
      imports: [Privacy],
      providers: [provideRouter([])],
    }).compileComponents();
    const fixture = TestBed.createComponent(Privacy);
    await fixture.whenStable();
    el = fixture.nativeElement;
    text = el.textContent?.replace(/\s+/g, ' ') ?? '';
  });

  it('has one h1 and the AdSense-required disclosures', () => {
    expect(el.querySelectorAll('h1').length).toBe(1);
    expect(text).toContain('Google');
    expect(text).toContain('cookies');
    expect(text).toContain("use cookies to serve ads based on a user's prior visits");
    expect(el.querySelector('a[href="https://www.google.com/settings/ads"]')).toBeTruthy();
    expect(el.querySelector('a[href="https://www.aboutads.info"]')).toBeTruthy();
  });

  it('refers to the operator generically and names no person, address or email', () => {
    expect(text).toContain('operator of osrscalctool.com');
    expect(text).not.toMatch(/[\w.]+@[\w.]+\.\w+/);
    expect(el.querySelector('a[href^="mailto:"]')).toBeNull();
  });

  it('lists each storage key and says the site sets no cookies of its own', () => {
    for (const key of Object.values(STORAGE_ITEMS)) expect(text).toContain(key);
    expect(text).toContain("The site's own code sets no cookies");
  });

  describe('the stored keys it lists are the ones the code really uses', () => {
    afterEach(() => TestBed.resetTestingModule());

    it('theme and player state write to localStorage under the listed keys, and nothing else', () => {
      TestBed.inject(ThemeService).setTheme('dark');
      TestBed.inject(PlayerStateService).setPlayer('Test', []);
      TestBed.tick();
      expect(localStorage.getItem(STORAGE_ITEMS.theme)).toBe('dark');
      expect(localStorage.getItem(STORAGE_ITEMS.player)).toContain('"playerName":"Test"');
      expect(Object.keys(localStorage).sort()).toEqual(
        [STORAGE_ITEMS.player, STORAGE_ITEMS.theme].sort(),
      );
    });

    it('the icon cache uses an IndexedDB database with the listed name', async () => {
      await TestBed.inject(IconCacheService).set('item:1', 'data:x');
      const databases = await indexedDB.databases();
      expect(databases.map((d) => d.name)).toContain(STORAGE_ITEMS.icons);
    });

    it('the recovery marker key matches the resolver', () => {
      expect(STORAGE_ITEMS.reload).toBe(SNAPSHOT_RELOAD_KEY);
    });

    it('persisted player state holds exactly the fields the policy describes', () => {
      const player = TestBed.inject(PlayerStateService);
      player.setPlayer('Test', [{ skillName: 'Mining', rank: 1, level: 2, experience: 3 }]);
      player.toggleQuest('Some Quest');
      TestBed.tick();
      const stored = JSON.parse(localStorage.getItem(STORAGE_ITEMS.player)!);
      expect(Object.keys(stored).sort()).toEqual([
        'completedQuests',
        'lastUpdated',
        'playerName',
        'skills',
      ]);
      expect(Object.keys(stored.skills[0]).sort()).toEqual([
        'experience',
        'level',
        'rank',
        'skillName',
      ]);
    });
  });
});
