import { Injectable, signal, effect, inject, PLATFORM_ID } from '@angular/core';
import { DOCUMENT, isPlatformBrowser } from '@angular/common';

export type Theme = 'system' | 'light' | 'dark';

export const THEME_STORAGE_KEY = 'osrs-theme';

@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly root = inject(DOCUMENT).documentElement;

  readonly theme = signal<Theme>(this.isBrowser ? readStoredTheme() : 'system');

  constructor() {
    effect(() => {
      const t = this.theme();
      // 'system' leaves the attribute off so the prefers-color-scheme media query decides.
      if (t === 'light' || t === 'dark') this.root.setAttribute('data-theme', t);
      else this.root.removeAttribute('data-theme');
      if (this.isBrowser) storeTheme(t);
    });
  }

  setTheme(theme: Theme): void {
    this.theme.set(theme);
  }
}

/**
 * Storage can throw even to be looked at (blocked cookies raise a SecurityError, a full quota
 * raises on write). The theme is a preference, so any failure falls back to 'system' / not saving.
 */
function readStoredTheme(): Theme {
  try {
    const stored = localStorage.getItem(THEME_STORAGE_KEY);
    return stored === 'light' || stored === 'dark' ? stored : 'system';
  } catch {
    return 'system';
  }
}

function storeTheme(theme: Theme): void {
  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // storage unavailable: the choice applies for this visit only
  }
}
