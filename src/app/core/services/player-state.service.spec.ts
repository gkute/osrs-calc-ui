import { TestBed } from '@angular/core/testing';
import { PlayerStateService } from './player-state.service';

const KEY = 'osrs-player-state';

describe('PlayerStateService', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => {
    vi.restoreAllMocks();
    TestBed.resetTestingModule();
  });

  it('restores a saved player and completed quests', () => {
    localStorage.setItem(
      KEY,
      JSON.stringify({
        playerName: 'Zezima',
        skills: [{ skillName: 'Mining', level: 70, experience: 1, rank: 1 }],
        lastUpdated: null,
        completedQuests: ['Some Quest'],
      }),
    );
    const service = TestBed.inject(PlayerStateService);
    expect(service.playerName()).toBe('Zezima');
    expect(service.getSkillLevel('Mining')).toBe(70);
    expect(service.completedQuests().has('Some Quest')).toBe(true);
  });

  it('persists changes through the effect', () => {
    const service = TestBed.inject(PlayerStateService);
    service.toggleQuest('Some Quest');
    TestBed.tick();
    expect(JSON.parse(localStorage.getItem(KEY)!).completedQuests).toEqual(['Some Quest']);
  });

  it('starts empty and keeps working when the localStorage getter throws', () => {
    vi.spyOn(window, 'localStorage', 'get').mockImplementation(() => {
      throw new DOMException('denied', 'SecurityError');
    });
    const service = TestBed.inject(PlayerStateService);
    expect(service.playerName()).toBe('');
    service.toggleQuest('Some Quest');
    expect(() => TestBed.tick()).not.toThrow();
    expect(service.completedQuests().has('Some Quest')).toBe(true);
    expect(() => service.clear()).not.toThrow();
    expect(service.completedQuests().size).toBe(0);
  });

  it('keeps state in memory when writing fails', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('full', 'QuotaExceededError');
    });
    const service = TestBed.inject(PlayerStateService);
    service.setPlayer('Zezima', []);
    expect(() => TestBed.tick()).not.toThrow();
    expect(service.playerName()).toBe('Zezima');
  });
});
