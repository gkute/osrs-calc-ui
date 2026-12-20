import {
  AfterViewInit,
  DestroyRef,
  Directive,
  ElementRef,
  PLATFORM_ID,
  inject,
  signal,
} from '@angular/core';
import { isPlatformBrowser } from '@angular/common';

/**
 * Wraps a sideways-scrolling `.table-scroll` and shows an edge shadow on whichever side has more to
 * scroll to, so a table wider than its box is never silently cut off. Put it on a frame element around
 * the scroller: `<div appScrollHint><div class="table-scroll">...</div></div>`. The shadows themselves
 * are drawn by `.table-frame` in `_tables.scss`; this only reports which sides still have content.
 */
@Directive({
  selector: '[appScrollHint]',
  host: {
    class: 'table-frame',
    '[class.table-frame--more-end]': 'moreEnd()',
    '[class.table-frame--more-start]': 'moreStart()',
  },
})
export class ScrollHint implements AfterViewInit {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly destroyRef = inject(DestroyRef);
  private readonly browser = isPlatformBrowser(inject(PLATFORM_ID));

  readonly moreStart = signal(false);
  readonly moreEnd = signal(false);

  ngAfterViewInit(): void {
    if (!this.browser) return;
    const scroller = this.host.querySelector<HTMLElement>('.table-scroll');
    if (!scroller) return;

    const update = () => this.update(scroller);
    scroller.addEventListener('scroll', update, { passive: true });
    this.destroyRef.onDestroy(() => scroller.removeEventListener('scroll', update));

    if (typeof ResizeObserver !== 'undefined') {
      const observer = new ResizeObserver(update);
      observer.observe(scroller);
      if (scroller.firstElementChild) observer.observe(scroller.firstElementChild);
      this.destroyRef.onDestroy(() => observer.disconnect());
    }
    update();
  }

  /** Reads the scroller's geometry; a pixel of slack stops fractional widths from showing a shadow. */
  update(scroller: HTMLElement): void {
    const max = scroller.scrollWidth - scroller.clientWidth;
    this.moreStart.set(max > 1 && scroller.scrollLeft > 1);
    this.moreEnd.set(max > 1 && scroller.scrollLeft < max - 1);
  }
}
