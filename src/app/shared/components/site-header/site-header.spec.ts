import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { ThemeService } from '../../../core/services/theme.service';
import { SiteHeader } from './site-header';

describe('SiteHeader', () => {
  let fixture: ComponentFixture<SiteHeader>;
  let el: HTMLElement;
  let theme: ThemeService;

  const q = <T extends HTMLElement>(selector: string) => el.querySelector<T>(selector)!;
  const qa = (selector: string) => Array.from(el.querySelectorAll<HTMLElement>(selector));

  beforeEach(async () => {
    localStorage.clear();
    await TestBed.configureTestingModule({
      imports: [SiteHeader],
      providers: [provideRouter([{ path: '**', children: [] }])],
    }).compileComponents();
    theme = TestBed.inject(ThemeService);
    fixture = TestBed.createComponent(SiteHeader);
    el = fixture.nativeElement;
    fixture.detectChanges();
  });

  afterEach(() => {
    document.documentElement.removeAttribute('data-theme');
    document.getElementById(phoneLayoutStyleId)?.remove();
  });

  /**
   * jsdom applies media queries against a fixed 1024px-wide viewport, where the bar is inline and the
   * hamburger is `display: none` (and so cannot take focus). The drawer tests need the phone layout,
   * so this puts the hamburger back on screen the way a viewport under the `md` breakpoint does.
   */
  const phoneLayoutStyleId = 'site-header-spec-phone-layout';
  const usePhoneLayout = () => {
    const style = document.createElement('style');
    style.id = phoneLayoutStyleId;
    style.textContent = '.hamburger { display: inline-grid !important; }';
    document.head.appendChild(style);
  };

  it('renders one header with a labelled nav', () => {
    expect(el.querySelectorAll('header').length).toBe(1);
    expect(q('nav').getAttribute('aria-label')).toBe('Main');
  });

  it('keeps an accessible name on the brand link that contains its visible text', () => {
    // The visible name is hidden on very narrow screens, so the link must not rely on it.
    const brand = q('.brand');
    expect(brand.getAttribute('aria-label')).toContain(q('.brand__name').textContent!.trim());
  });

  it('links to all 18 calculators, the calculators index, the XP table, guides and about', () => {
    expect(qa('.menu__grid a[href^="/skills/"]').length).toBe(18);
    const hrefs = qa('a').map((a) => a.getAttribute('href'));
    for (const href of ['/', '/skills', '/xp-table', '/guides', '/about']) {
      expect(hrefs).toContain(href);
    }
  });

  it('toggles the calculators menu with aria-expanded and the hidden attribute', () => {
    const button = q<HTMLButtonElement>('.nav__button');
    const menu = q('#calculator-menu');
    expect(button.getAttribute('aria-expanded')).toBe('false');
    expect(menu.hidden).toBe(true);
    button.click();
    fixture.detectChanges();
    expect(button.getAttribute('aria-expanded')).toBe('true');
    expect(button.getAttribute('aria-controls')).toBe('calculator-menu');
    expect(menu.hidden).toBe(false);
    button.click();
    fixture.detectChanges();
    expect(menu.hidden).toBe(true);
  });

  it('marks exactly the active theme with aria-pressed', () => {
    const pressed = () => qa('.theme-control__button').map((b) => b.getAttribute('aria-pressed'));
    expect(pressed()).toEqual(['true', 'false', 'false']);
    theme.setTheme('dark');
    fixture.detectChanges();
    expect(pressed()).toEqual(['false', 'false', 'true']);
  });

  it('calls ThemeService.setTheme from the theme control', () => {
    const spy = vi.spyOn(theme, 'setTheme');
    const [system, light, dark] = qa('.theme-control__button');
    light.click();
    dark.click();
    system.click();
    expect(spy.mock.calls.map((c) => c[0])).toEqual(['light', 'dark', 'system']);
  });

  it('gives every theme button an accessible name', () => {
    for (const button of qa('.theme-control__button')) {
      expect(button.getAttribute('aria-label')).toBeTruthy();
    }
  });

  it('opens the drawer with the hamburger and reflects it in aria-expanded', () => {
    const hamburger = q<HTMLButtonElement>('.hamburger');
    expect(hamburger.getAttribute('aria-expanded')).toBe('false');
    expect(hamburger.getAttribute('aria-controls')).toBe('site-nav');
    expect(q('#site-nav').classList).not.toContain('nav--open');
    hamburger.click();
    fixture.detectChanges();
    expect(hamburger.getAttribute('aria-expanded')).toBe('true');
    expect(q('#site-nav').classList).toContain('nav--open');
  });

  it('closes the drawer on Escape and returns focus to the hamburger', () => {
    usePhoneLayout();
    const hamburger = q<HTMLButtonElement>('.hamburger');
    hamburger.click();
    fixture.detectChanges();
    q('.nav__link:not(.nav__button)').focus();
    q('header').dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    fixture.detectChanges();
    expect(hamburger.getAttribute('aria-expanded')).toBe('false');
    expect(document.activeElement).toBe(hamburger);
  });

  it('closes the calculators menu on Escape and returns focus to its button', () => {
    const button = q<HTMLButtonElement>('.nav__button');
    button.click();
    fixture.detectChanges();
    q('.menu__link').focus();
    q('header').dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    fixture.detectChanges();
    expect(button.getAttribute('aria-expanded')).toBe('false');
    expect(document.activeElement).toBe(button);
  });

  it('closes the menu and drawer when a link inside is followed', () => {
    q<HTMLButtonElement>('.hamburger').click();
    q<HTMLButtonElement>('.nav__button').click();
    fixture.detectChanges();
    q<HTMLAnchorElement>('.menu__link').click();
    fixture.detectChanges();
    expect(q('.hamburger').getAttribute('aria-expanded')).toBe('false');
    expect(q('.nav__button').getAttribute('aria-expanded')).toBe('false');
  });

  it('closes the menu on a click outside the header', () => {
    q<HTMLButtonElement>('.nav__button').click();
    fixture.detectChanges();
    document.body.click();
    fixture.detectChanges();
    expect(q('.nav__button').getAttribute('aria-expanded')).toBe('false');
  });

  describe('mobile drawer keyboard use', () => {
    const hamburger = () => q<HTMLButtonElement>('.hamburger');
    const calculatorsButton = () => q<HTMLButtonElement>('.nav__button');
    const lastLink = () => qa('#site-nav .nav__item > a.nav__link').at(-1)!;
    const press = (target: HTMLElement, shiftKey = false) => {
      const event = new KeyboardEvent('keydown', {
        key: 'Tab',
        shiftKey,
        bubbles: true,
        cancelable: true,
      });
      target.dispatchEvent(event);
      fixture.detectChanges();
      return event;
    };
    const openDrawer = () => {
      hamburger().click();
      fixture.detectChanges();
    };

    beforeEach(() => usePhoneLayout());

    it('moves focus to the first item of the drawer when it opens', () => {
      openDrawer();
      expect(document.activeElement).toBe(calculatorsButton());
      expect(hamburger().getAttribute('aria-expanded')).toBe('true');
    });

    it('keeps aria-expanded and aria-controls pointing at the drawer, open and closed', () => {
      expect(hamburger().getAttribute('aria-controls')).toBe(q('nav').id);
      expect(hamburger().getAttribute('aria-expanded')).toBe('false');
      openDrawer();
      expect(hamburger().getAttribute('aria-expanded')).toBe('true');
      hamburger().click();
      fixture.detectChanges();
      expect(hamburger().getAttribute('aria-expanded')).toBe('false');
    });

    it('sends Tab from the last link to the hamburger, and from the hamburger back to the first item', () => {
      openDrawer();
      lastLink().focus();
      const toToggle = press(lastLink());
      expect(toToggle.defaultPrevented).toBe(true);
      expect(document.activeElement).toBe(hamburger());
      press(hamburger());
      expect(document.activeElement).toBe(calculatorsButton());
      // Still open: the focus never left the header, so nothing closed it.
      expect(hamburger().getAttribute('aria-expanded')).toBe('true');
      expect(q('#site-nav').classList).toContain('nav--open');
    });

    it('sends Shift+Tab from the first item to the hamburger, and from the hamburger to the last link', () => {
      openDrawer();
      press(calculatorsButton(), true);
      expect(document.activeElement).toBe(hamburger());
      press(hamburger(), true);
      expect(document.activeElement).toBe(lastLink());
    });

    it('steps through the open Calculators menu between the first item and the next link', () => {
      openDrawer();
      calculatorsButton().click();
      fixture.detectChanges();
      press(calculatorsButton());
      expect(document.activeElement).toBe(q('.menu__link'));
      const all = q<HTMLAnchorElement>('.menu__all');
      all.focus();
      press(all);
      expect(document.activeElement?.textContent?.trim()).toBe('XP Table');
    });

    it('leaves Tab alone while the drawer is closed', () => {
      lastLink().focus();
      expect(press(lastLink()).defaultPrevented).toBe(false);
    });

    it('leaves Tab alone when the hamburger is not shown (the bar is inline)', () => {
      openDrawer();
      const real = window.getComputedStyle.bind(window);
      vi.spyOn(window, 'getComputedStyle').mockImplementation((node, pseudo) => {
        const style = real(node, pseudo);
        return node === hamburger()
          ? ({ ...style, display: 'none' } as CSSStyleDeclaration)
          : style;
      });
      lastLink().focus();
      expect(press(lastLink()).defaultPrevented).toBe(false);
      vi.restoreAllMocks();
    });

    it('closes the drawer on Escape, returns focus to the hamburger and updates aria-expanded', () => {
      openDrawer();
      lastLink().focus();
      lastLink().dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      fixture.detectChanges();
      expect(hamburger().getAttribute('aria-expanded')).toBe('false');
      expect(q('#site-nav').classList).not.toContain('nav--open');
      expect(document.activeElement).toBe(hamburger());
    });

    it('closes an open drawer when the window grows until the hamburger is gone', () => {
      openDrawer();
      const real = window.getComputedStyle.bind(window);
      vi.spyOn(window, 'getComputedStyle').mockImplementation((node, pseudo) => {
        const style = real(node, pseudo);
        return node === hamburger()
          ? ({ ...style, display: 'none' } as CSSStyleDeclaration)
          : style;
      });
      window.dispatchEvent(new Event('resize'));
      fixture.detectChanges();
      expect(q('#site-nav').classList).not.toContain('nav--open');
      vi.restoreAllMocks();
    });

    it('keeps the drawer open on a resize while the hamburger is still shown', () => {
      openDrawer();
      window.dispatchEvent(new Event('resize'));
      fixture.detectChanges();
      expect(q('#site-nav').classList).toContain('nav--open');
    });
  });

  describe('Calculators menu and focus', () => {
    const leave = (to: HTMLElement | null, from: HTMLElement = q('.menu__all')) => {
      from.dispatchEvent(
        new FocusEvent('focusout', { bubbles: true, relatedTarget: to as EventTarget | null }),
      );
      fixture.detectChanges();
    };
    const menuOpen = () => calculatorsButton().getAttribute('aria-expanded');
    const calculatorsButton = () => q<HTMLButtonElement>('.nav__button');
    beforeEach(() => {
      calculatorsButton().click();
      fixture.detectChanges();
    });

    it('closes when focus moves on to the next link in the bar', () => {
      leave(qa('.nav__item > a.nav__link')[0]);
      expect(menuOpen()).toBe('false');
    });

    it('closes when focus leaves the header altogether', () => {
      leave(document.body);
      expect(menuOpen()).toBe('false');
    });

    it('stays open while focus moves between the button and the menu links', () => {
      leave(q('.menu__link'), calculatorsButton());
      expect(menuOpen()).toBe('true');
      leave(q('.menu__all'), q('.menu__link'));
      expect(menuOpen()).toBe('true');
      leave(calculatorsButton(), q('.menu__all'));
      expect(menuOpen()).toBe('true');
    });

    it('stays open when focus is lost to nothing, as after a click on blank space inside it', () => {
      leave(null);
      expect(menuOpen()).toBe('true');
    });
  });
});
