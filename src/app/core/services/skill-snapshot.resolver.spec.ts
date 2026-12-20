import { PLATFORM_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, RouterStateSnapshot, convertToParamMap } from '@angular/router';
import { skillSnapshotLoaders } from '../data/skill-snapshot.loader';
import {
  FULL_PAGE_NAVIGATE,
  SNAPSHOT_RELOAD_KEY,
  skillSnapshotResolver,
  snapshotsResolver,
} from './skill-snapshot.resolver';
import { SkillSnapshotStore } from './skill-snapshot.store';
import { SkillSnapshot } from '../models/osrs.models';

function route(skill: string | null): ActivatedRouteSnapshot {
  return { paramMap: convertToParamMap(skill ? { skill } : {}) } as ActivatedRouteSnapshot;
}

describe('skillSnapshotResolver', () => {
  const navigate = vi.fn();
  const originalMiningLoader = skillSnapshotLoaders['mining'];

  const run = (skill: string | null, url = '/skills/mining?level=5') =>
    TestBed.runInInjectionContext(() =>
      skillSnapshotResolver(route(skill), { url } as RouterStateSnapshot),
    ) as Promise<unknown>;

  beforeEach(() => {
    navigate.mockReset();
    sessionStorage.clear();
    TestBed.configureTestingModule({
      providers: [{ provide: FULL_PAGE_NAVIGATE, useValue: navigate }],
    });
  });

  afterEach(() => {
    skillSnapshotLoaders['mining'] = originalMiningLoader;
  });

  it('loads the snapshot into the store', async () => {
    const store = TestBed.inject(SkillSnapshotStore);
    expect(store.has('mining')).toBe(false);
    const result = (await run('Mining')) as { skill: string };
    expect(result.skill).toBe('mining');
    expect(store.get('mining')?.actions.length).toBeGreaterThanOrEqual(41);
  });

  it('returns null for unknown or missing skills', async () => {
    expect(await run('nope')).toBeNull();
    expect(await run(null)).toBeNull();
  });

  it('returns the snapshot already in the store without invoking the loader', async () => {
    const seeded = {
      skill: 'mining',
      actions: [],
      quests: [],
      outfit: null,
    } as unknown as SkillSnapshot;
    TestBed.inject(SkillSnapshotStore).set(seeded);
    const loader = vi.fn();
    skillSnapshotLoaders['mining'] = loader;

    expect(await run('mining')).toBe(seeded);
    expect(loader).not.toHaveBeenCalled();
  });

  describe('when the lazy chunk fails to load', () => {
    const failure = new Error('Failed to fetch dynamically imported module');
    beforeEach(() => {
      skillSnapshotLoaders['mining'] = () => Promise.reject(failure);
    });

    it('does a single full-page navigation to the target URL and keeps the router pending', async () => {
      const outcome = await Promise.race([
        run('mining').then(() => 'settled'),
        new Promise((r) => setTimeout(() => r('pending'), 20)),
      ]);
      expect(outcome).toBe('pending');
      expect(navigate).toHaveBeenCalledExactlyOnceWith('/skills/mining?level=5');
      expect(sessionStorage.getItem(SNAPSHOT_RELOAD_KEY)).toBe('/skills/mining?level=5');
    });

    it('rethrows instead of looping when it already reloaded for this URL', async () => {
      sessionStorage.setItem(SNAPSHOT_RELOAD_KEY, '/skills/mining?level=5');
      await expect(run('mining')).rejects.toBe(failure);
      expect(navigate).not.toHaveBeenCalled();
    });

    it('rethrows when sessionStorage is unavailable (cannot guard against a loop)', async () => {
      const spy = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
        throw new Error('denied');
      });
      try {
        await expect(run('mining')).rejects.toBe(failure);
        expect(navigate).not.toHaveBeenCalled();
      } finally {
        spy.mockRestore();
      }
    });

    it('never reloads on the server', async () => {
      TestBed.overrideProvider(PLATFORM_ID, { useValue: 'server' });
      await expect(run('mining')).rejects.toBe(failure);
      expect(navigate).not.toHaveBeenCalled();
      expect(sessionStorage.getItem(SNAPSHOT_RELOAD_KEY)).toBeNull();
    });

    it('clears the marker after a later successful load', async () => {
      sessionStorage.setItem(SNAPSHOT_RELOAD_KEY, '/skills/mining?level=5');
      skillSnapshotLoaders['mining'] = originalMiningLoader;
      await run('mining');
      expect(sessionStorage.getItem(SNAPSHOT_RELOAD_KEY)).toBeNull();
    });
  });
});

describe('snapshotsResolver', () => {
  const original = skillSnapshotLoaders['mining'];

  afterEach(() => {
    skillSnapshotLoaders['mining'] = original;
  });

  const run = (...slugs: string[]) =>
    TestBed.runInInjectionContext(() =>
      snapshotsResolver(...slugs)({} as ActivatedRouteSnapshot, {} as RouterStateSnapshot),
    ) as Promise<boolean>;

  it('loads every requested snapshot into the store', async () => {
    expect(await run('mining', 'prayer')).toBe(true);
    const store = TestBed.inject(SkillSnapshotStore);
    expect(store.has('mining')).toBe(true);
    expect(store.has('prayer')).toBe(true);
  });

  it('resolves false instead of throwing when a snapshot cannot be loaded', async () => {
    skillSnapshotLoaders['mining'] = () => Promise.reject(new Error('chunk load failed'));
    expect(await run('mining')).toBe(false);
  });
});
