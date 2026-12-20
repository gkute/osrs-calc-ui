import { TestBed } from '@angular/core/testing';
import { ThemeService } from './theme.service';

describe('ThemeService', () => {
  const root = () => document.documentElement;

  function setup() {
    TestBed.configureTestingModule({});
    return TestBed.inject(ThemeService);
  }

  beforeEach(() => {
    localStorage.clear();
    root().removeAttribute('data-theme');
  });
  afterEach(() => {
    TestBed.resetTestingModule();
    root().removeAttribute('data-theme');
  });

  it('defaults to system when localStorage is empty', () => {
    const service = setup();
    expect(service.theme()).toBe('system');
  });

  it('reads initial theme from localStorage', () => {
    localStorage.setItem('osrs-theme', 'dark');
    const service = setup();
    expect(service.theme()).toBe('dark');
  });

  it('falls back to system for an unrecognised stored value', () => {
    localStorage.setItem('osrs-theme', 'purple');
    expect(setup().theme()).toBe('system');
  });

  it('setTheme updates the theme signal', () => {
    const service = setup();
    service.setTheme('light');
    expect(service.theme()).toBe('light');
  });

  it('sets data-theme="light" on the root element for light', () => {
    const service = setup();
    service.setTheme('light');
    TestBed.flushEffects();
    expect(root().dataset['theme']).toBe('light');
  });

  it('sets data-theme="dark" on the root element for dark', () => {
    const service = setup();
    service.setTheme('dark');
    TestBed.flushEffects();
    expect(root().dataset['theme']).toBe('dark');
  });

  it('removes data-theme for system', () => {
    const service = setup();
    service.setTheme('dark');
    TestBed.flushEffects();
    service.setTheme('system');
    TestBed.flushEffects();
    expect(root().hasAttribute('data-theme')).toBe(false);
  });

  it('persists theme to localStorage via effect', () => {
    const service = setup();
    service.setTheme('dark');
    TestBed.flushEffects();
    expect(localStorage.getItem('osrs-theme')).toBe('dark');
  });

  describe('when storage throws', () => {
    afterEach(() => vi.restoreAllMocks());

    it('constructs and works when the localStorage getter itself throws (blocked cookies)', () => {
      vi.spyOn(window, 'localStorage', 'get').mockImplementation(() => {
        throw new DOMException('denied', 'SecurityError');
      });
      const service = setup();
      expect(service.theme()).toBe('system');
      service.setTheme('dark');
      expect(() => TestBed.flushEffects()).not.toThrow();
      expect(root().dataset['theme']).toBe('dark');
    });

    it('keeps the theme for this visit when writing fails (quota exceeded)', () => {
      localStorage.setItem('osrs-theme', 'light');
      vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
        throw new DOMException('full', 'QuotaExceededError');
      });
      const service = setup();
      expect(service.theme()).toBe('light');
      service.setTheme('dark');
      expect(() => TestBed.flushEffects()).not.toThrow();
      expect(service.theme()).toBe('dark');
      expect(root().dataset['theme']).toBe('dark');
    });
  });
});
