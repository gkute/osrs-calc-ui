import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import { InjectionToken, PLATFORM_ID, inject } from '@angular/core';
import { ResolveFn } from '@angular/router';
import { loadSkillSnapshot } from '../data/skill-snapshot.loader';
import { SkillSnapshot } from '../models/osrs.models';
import { SkillSnapshotStore } from './skill-snapshot.store';

/** Performs a full-page navigation (overridable in tests). */
export const FULL_PAGE_NAVIGATE = new InjectionToken<(url: string) => void>('FULL_PAGE_NAVIGATE', {
  providedIn: 'root',
  factory: () => {
    const win = inject(DOCUMENT).defaultView;
    return (url) => win?.location.assign(url);
  },
});

/** sessionStorage key remembering the URL we already reloaded for, so a failure can never loop. */
export const SNAPSHOT_RELOAD_KEY = 'skill-snapshot-reload';

/** Returns the skill's snapshot from the store, loading (and storing) it first when needed. */
export async function ensureSkillSnapshot(
  store: SkillSnapshotStore,
  slug: string,
): Promise<SkillSnapshot | null> {
  const existing = store.get(slug);
  if (existing) return existing;
  const snapshot = await loadSkillSnapshot(slug);
  if (snapshot) store.set(snapshot);
  return snapshot;
}

/**
 * Resolver factory for pages (guides) that read several snapshots: loads them into the store before
 * the route activates. A load failure is not fatal; the page shows a message when data is missing.
 */
export function snapshotsResolver(...slugs: string[]): ResolveFn<boolean> {
  return async () => {
    const store = inject(SkillSnapshotStore);
    try {
      await Promise.all(slugs.map((slug) => ensureSkillSnapshot(store, slug)));
      return true;
    } catch {
      return false;
    }
  };
}

/** Loads the skill's snapshot into the store before the route activates. */
export const skillSnapshotResolver: ResolveFn<SkillSnapshot | null> = async (route, state) => {
  const store = inject(SkillSnapshotStore);
  const isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  const navigate = inject(FULL_PAGE_NAVIGATE);
  const slug = (route.paramMap.get('skill') ?? '').toLowerCase();
  if (!slug) return null;

  try {
    const snapshot = await ensureSkillSnapshot(store, slug);
    if (isBrowser) clearReloadMarker();
    return snapshot;
  } catch (error) {
    // A lazy snapshot chunk can 404 after a deploy for a tab opened before it. Recover with one
    // full-page load of the target URL (which fetches the new index.html and chunk names). Never
    // on the server, and never twice for the same URL: if the marker is already set, or storage is
    // unavailable so we cannot tell, surface the original error instead.
    if (
      isBrowser &&
      state.url.startsWith('/') &&
      !state.url.startsWith('//') &&
      markReload(state.url)
    ) {
      navigate(state.url);
      return new Promise<never>(() => {}); // the page is unloading; keep the router pending
    }
    throw error;
  }
};

/** Records that we are about to reload for `url`; false when we already did (or cannot tell). */
function markReload(url: string): boolean {
  try {
    if (sessionStorage.getItem(SNAPSHOT_RELOAD_KEY) === url) return false;
    sessionStorage.setItem(SNAPSHOT_RELOAD_KEY, url);
    return true;
  } catch {
    return false;
  }
}

function clearReloadMarker(): void {
  try {
    sessionStorage.removeItem(SNAPSHOT_RELOAD_KEY);
  } catch {
    // storage unavailable: nothing to clear
  }
}
