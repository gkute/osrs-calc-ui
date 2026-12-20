import { TestBed } from '@angular/core/testing';
import { firstValueFrom, toArray } from 'rxjs';
import { SkillDataService } from './skill-data.service';
import { SkillSnapshotStore } from './skill-snapshot.store';
import { SkillSnapshot } from '../models/osrs.models';

const miningSnapshot: SkillSnapshot = {
  skill: 'mining',
  actions: [{ name: 'Clay', category: 'Ore', levelRequired: 1, experience: 5 }],
  quests: ['Some Quest'],
  outfit: {
    outfitName: 'Prospector',
    pieces: [{ name: 'Helmet', bonusPercent: 0.4 }],
    fullSetBonusPercent: 2.5,
  },
};

describe('SkillDataService', () => {
  let service: SkillDataService;
  let store: SkillSnapshotStore;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    store = TestBed.inject(SkillSnapshotStore);
    service = TestBed.inject(SkillDataService);
  });

  it('reads actions from the store', async () => {
    store.set(miningSnapshot);
    expect(await firstValueFrom(service.getActions('mining'))).toEqual(miningSnapshot.actions);
  });

  it('is case-insensitive', async () => {
    store.set(miningSnapshot);
    expect(await firstValueFrom(service.getActions('Mining'))).toEqual(miningSnapshot.actions);
    expect(await firstValueFrom(service.getSkillQuests('MINING'))).toEqual(['Some Quest']);
  });

  it('returns empty arrays for skills that are not loaded', async () => {
    expect(await firstValueFrom(service.getActions('mining'))).toEqual([]);
    expect(await firstValueFrom(service.getSkillQuests('mining'))).toEqual([]);
    expect(await firstValueFrom(service.getPrayerBonuses())).toEqual([]);
  });

  it('emits the outfit when there is one', async () => {
    store.set(miningSnapshot);
    expect(await firstValueFrom(service.getSkillOutfit('mining'))).toEqual(miningSnapshot.outfit!);
  });

  it('getSkillOutfit completes without emitting when there is no outfit', async () => {
    store.set({ ...miningSnapshot, skill: 'cooking', outfit: null });
    expect(await firstValueFrom(service.getSkillOutfit('cooking').pipe(toArray()))).toEqual([]);
    expect(await firstValueFrom(service.getSkillOutfit('agility').pipe(toArray()))).toEqual([]);
  });

  it('serves farming patches and prayer bonuses from their snapshots', async () => {
    const patches = {
      treePatches: [],
      fruitTreePatches: [],
      herbPatches: [],
      hardwoodPatches: [],
      specialPatches: [],
    };
    const bonuses = [{ name: 'Gilded altar', multiplier: 3.5, description: 'x' }];
    store.set({ skill: 'farming', actions: [], quests: [], outfit: null, farmingPatches: patches });
    store.set({ skill: 'prayer', actions: [], quests: [], outfit: null, prayerBonuses: bonuses });
    expect(await firstValueFrom(service.getFarmingPatches())).toEqual(patches);
    expect(await firstValueFrom(service.getPrayerBonuses())).toEqual(bonuses);
  });

  it('getFarmingPatches completes without emitting when farming is not loaded', async () => {
    expect(await firstValueFrom(service.getFarmingPatches().pipe(toArray()))).toEqual([]);
  });
});
