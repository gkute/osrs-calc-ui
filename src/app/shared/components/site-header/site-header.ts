import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  HostListener,
  Injector,
  afterNextRender,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { Theme, ThemeService } from '../../../core/services/theme.service';
import { calculatorLinks } from '../../../core/data/site-nav';
import { Icon, IconName } from '../icon/icon';

interface ThemeOption {
  value: Theme;
  label: string;
  icon: IconName;
}

@Component({
  selector: 'app-site-header',
  imports: [RouterLink, RouterLinkActive, Icon],
  templateUrl: './site-header.html',
  styleUrl: './site-header.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SiteHeader {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);
  private readonly destroyRef = inject(DestroyRef);
  readonly themeService = inject(ThemeService);

  readonly calculators = calculatorLinks;
  readonly themeOptions: readonly ThemeOption[] = [
    { value: 'system', label: 'Use the system theme', icon: 'monitor' },
    { value: 'light', label: 'Use the light theme', icon: 'sun' },
    { value: 'dark', label: 'Use the dark theme', icon: 'moon' },
  ];

  /** The Calculators disclosure (desktop dropdown / mobile accordion). */
  readonly menuOpen = signal(false);
  /** The mobile drawer. */
  readonly drawerOpen = signal(false);

  private readonly menuButton = viewChild<ElementRef<HTMLButtonElement>>('menuButton');
  private readonly drawerButton = viewChild<ElementRef<HTMLButtonElement>>('drawerButton');
  /** The list item holding the Calculators button and its menu. */
  private readonly menuItem = viewChild<ElementRef<HTMLElement>>('menuItem');

  constructor() {
    // Widening the window past the drawer breakpoint hides the hamburger, so an open drawer is closed
    // rather than left holding the keyboard. Browser only: the server has no window to listen to.
    afterNextRender(() => {
      const onResize = () => {
        if (this.drawerOpen() && !this.hamburgerShown()) this.drawerOpen.set(false);
      };
      window.addEventListener('resize', onResize);
      this.destroyRef.onDestroy(() => window.removeEventListener('resize', onResize));
    });
  }

  toggleMenu(): void {
    this.menuOpen.update((open) => !open);
  }

  toggleDrawer(): void {
    const open = !this.drawerOpen();
    this.drawerOpen.set(open);
    if (!open) this.menuOpen.set(false);
    // Once the drawer is on screen, focus moves into it so the keyboard starts at its first item.
    else afterNextRender(() => this.drawerStops()[0]?.focus(), { injector: this.injector });
  }

  setTheme(theme: Theme): void {
    this.themeService.setTheme(theme);
  }

  /** Following any link closes the menu and the drawer. */
  onNavClick(event: Event): void {
    if ((event.target as Element | null)?.closest('a')) this.closeAll();
  }

  /** Escape closes the open menu or drawer and returns focus to the control that opened it. */
  @HostListener('keydown.escape')
  onEscape(): void {
    if (this.menuOpen()) {
      this.menuOpen.set(false);
      this.menuButton()?.nativeElement.focus();
    } else if (this.drawerOpen()) {
      this.drawerOpen.set(false);
      this.drawerButton()?.nativeElement.focus();
    }
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: Event): void {
    if (!this.host.nativeElement.contains(event.target as Node)) this.closeAll();
  }

  /**
   * Tabbing out of the header closes the menu and the drawer, and tabbing out of the Calculators item
   * (to another link in the bar) closes its menu, so the dropdown never covers the page for keyboard
   * users. A focus move to nothing (a click on blank space) is left to the click handler.
   */
  @HostListener('focusout', ['$event'])
  onFocusOut(event: FocusEvent): void {
    const next = event.relatedTarget as Node | null;
    if (!next) return;
    if (!this.host.nativeElement.contains(next)) this.closeAll();
    else if (this.menuOpen() && !this.menuItem()?.nativeElement.contains(next))
      this.menuOpen.set(false);
  }

  /** Tab and Shift+Tab cycle through the open drawer and its toggle instead of leaving the header. */
  @HostListener('keydown.tab', ['$event'])
  onTab(event: Event): void {
    this.cycleFocus(event as KeyboardEvent, false);
  }

  @HostListener('keydown.shift.tab', ['$event'])
  onShiftTab(event: Event): void {
    this.cycleFocus(event as KeyboardEvent, true);
  }

  private cycleFocus(event: KeyboardEvent, backwards: boolean): void {
    if (!this.drawerOpen() || !this.hamburgerShown()) return;
    const hamburger = this.drawerButton()?.nativeElement;
    if (!hamburger) return;
    // The drawer's items in order, then the toggle that closes it, then round to the first item again.
    const stops = [...this.drawerStops(), hamburger];
    const at = stops.indexOf(document.activeElement as HTMLElement);
    if (at === -1) return;
    event.preventDefault();
    stops[(at + (backwards ? stops.length - 1 : 1)) % stops.length].focus();
  }

  /** The links and buttons in the drawer that can be reached now (not those in the closed menu). */
  private drawerStops(): HTMLElement[] {
    const nav = this.host.nativeElement.querySelector('#site-nav');
    return Array.from(nav?.querySelectorAll<HTMLElement>('a[href], button') ?? []).filter(
      (el) => !el.closest('[hidden]'),
    );
  }

  /** True while the hamburger is on screen, which is when the nav is a drawer. */
  private hamburgerShown(): boolean {
    const button = this.drawerButton()?.nativeElement;
    return !!button && getComputedStyle(button).display !== 'none';
  }

  private closeAll(): void {
    this.menuOpen.set(false);
    this.drawerOpen.set(false);
  }
}
