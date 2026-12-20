import { Component, PLATFORM_ID, ChangeDetectionStrategy } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ScrollHint } from './scroll-hint';

@Component({
  imports: [ScrollHint],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `<div appScrollHint>
    <div class="table-scroll"><table></table></div>
  </div>`,
})
class Host {}

/** jsdom has no layout, so the scroller's geometry is set by hand. */
function setGeometry(
  scroller: HTMLElement,
  geometry: { scrollWidth: number; clientWidth: number; scrollLeft: number },
): void {
  for (const [key, value] of Object.entries(geometry)) {
    Object.defineProperty(scroller, key, { value, configurable: true });
  }
}

describe('ScrollHint', () => {
  afterEach(() => vi.unstubAllGlobals());

  function setup() {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const frame = fixture.nativeElement.querySelector('[appScrollHint]') as HTMLElement;
    const scroller = frame.querySelector('.table-scroll') as HTMLElement;
    return { fixture, frame, scroller };
  }

  it('marks the frame, and shows no shadow when the table fits', () => {
    const { fixture, frame, scroller } = setup();
    setGeometry(scroller, { scrollWidth: 800, clientWidth: 800, scrollLeft: 0 });
    scroller.dispatchEvent(new Event('scroll'));
    fixture.detectChanges();
    expect(frame.classList).toContain('table-frame');
    expect(frame.classList).not.toContain('table-frame--more-end');
    expect(frame.classList).not.toContain('table-frame--more-start');
  });

  it('shows the end shadow while there is more to the right, and the start shadow once scrolled', () => {
    const { fixture, frame, scroller } = setup();
    setGeometry(scroller, { scrollWidth: 1400, clientWidth: 800, scrollLeft: 0 });
    scroller.dispatchEvent(new Event('scroll'));
    fixture.detectChanges();
    expect(frame.classList).toContain('table-frame--more-end');
    expect(frame.classList).not.toContain('table-frame--more-start');

    setGeometry(scroller, { scrollWidth: 1400, clientWidth: 800, scrollLeft: 300 });
    scroller.dispatchEvent(new Event('scroll'));
    fixture.detectChanges();
    expect(frame.classList).toContain('table-frame--more-end');
    expect(frame.classList).toContain('table-frame--more-start');

    setGeometry(scroller, { scrollWidth: 1400, clientWidth: 800, scrollLeft: 600 });
    scroller.dispatchEvent(new Event('scroll'));
    fixture.detectChanges();
    expect(frame.classList).not.toContain('table-frame--more-end');
    expect(frame.classList).toContain('table-frame--more-start');
  });

  it('does nothing on the server: no listener, no observer, no error', () => {
    TestBed.configureTestingModule({ providers: [{ provide: PLATFORM_ID, useValue: 'server' }] });
    const observers = vi.fn();
    vi.stubGlobal('ResizeObserver', observers);
    const add = vi.spyOn(HTMLElement.prototype, 'addEventListener');
    const fixture = TestBed.createComponent(Host);
    expect(() => fixture.detectChanges()).not.toThrow();
    const frame = fixture.nativeElement.querySelector('[appScrollHint]') as HTMLElement;
    expect(add.mock.calls.filter(([type]) => type === 'scroll')).toEqual([]);
    expect(observers).not.toHaveBeenCalled();
    expect(frame.classList).toContain('table-frame');
    expect(frame.classList).not.toContain('table-frame--more-end');
    add.mockRestore();
  });

  it('removes the scroll listener and disconnects the observer when destroyed', () => {
    const observed: { observe: ReturnType<typeof vi.fn>; disconnect: ReturnType<typeof vi.fn> }[] =
      [];
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe = vi.fn();
        disconnect = vi.fn();
        constructor() {
          observed.push(this);
        }
      },
    );
    const { fixture, scroller } = setup();
    const remove = vi.spyOn(scroller, 'removeEventListener');
    expect(observed.length).toBe(1);
    expect(observed[0].observe).toHaveBeenCalledWith(scroller);
    expect(observed[0].disconnect).not.toHaveBeenCalled();

    fixture.destroy();
    expect(remove).toHaveBeenCalledWith('scroll', expect.any(Function));
    expect(observed[0].disconnect).toHaveBeenCalledTimes(1);
  });
});
