import { TestBed } from '@angular/core/testing';
import { AdSlot, isValidAdSlotId } from './ad-slot';

function render(slot: string) {
  const fixture = TestBed.createComponent(AdSlot);
  fixture.componentRef.setInput('slot', slot);
  fixture.detectChanges();
  return fixture;
}

/** The component's CSS as the browser received it (it is emitted globally, ViewEncapsulation.None). */
const adCss = () =>
  [...document.head.querySelectorAll('style')]
    .map((style) => style.textContent ?? '')
    .filter((css) => css.includes('ad-slot__unit'))
    .join('\n');

/** (The build may write `min-width: 500px` as `width >= 500px`; both are read.)
 * The declarations that apply to each selector at a viewport width: base rules, then the min-width rules that match. */
function stylesAt(css: string, viewport: number): Record<string, Record<string, string>> {
  const mediaBlocks = [
    ...css.matchAll(
      /@media\s*\((?:min-width:\s*|width\s*>=\s*)(\d+)px\)\s*\{((?:[^{}]*\{[^{}]*\})*)\s*\}/g,
    ),
  ];
  const base = css.replace(/@media[^{]*\{(?:[^{}]*\{[^{}]*\})*\s*\}/g, '');
  const result: Record<string, Record<string, string>> = {};
  const apply = (text: string) => {
    for (const rule of text.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
      const selector = rule[1].trim();
      for (const declaration of rule[2].split(';')) {
        const [name, value] = declaration.split(':');
        if (name && value) (result[selector] ??= {})[name.trim()] = value.trim();
      }
    }
  };
  apply(base);
  mediaBlocks
    .map((m) => ({ min: Number(m[1]), body: m[2] }))
    .sort((a, b) => a.min - b.min)
    .filter((block) => block.min <= viewport)
    .forEach((block) => apply(block.body));
  return result;
}

describe('isValidAdSlotId', () => {
  it('accepts only digits', () => {
    expect(isValidAdSlotId('1234567890')).toBe(true);
    for (const id of ['XXXXXXXXXX', '', '12ab', '12 34', '-1', undefined, null]) {
      expect(isValidAdSlotId(id as string), String(id)).toBe(false);
    }
  });
});

describe('AdSlot with the placeholder slot ID', () => {
  it('renders nothing at all: no unit, no label, no wrapper to reserve space', () => {
    const el = render('XXXXXXXXXX').nativeElement as HTMLElement;
    expect(el.querySelector('ins')).toBeNull();
    expect(el.querySelector('.ad-slot')).toBeNull();
    expect(el.textContent?.trim()).toBe('');
    expect(el.children.length).toBe(0);
  });

  it('renders nothing when no slot is given, and never pushes to adsbygoogle', () => {
    window.adsbygoogle = [];
    const el = render('').nativeElement as HTMLElement;
    expect(el.children.length).toBe(0);
    expect(window.adsbygoogle).toEqual([]);
  });
});

describe('AdSlot with a numeric slot ID', () => {
  it('renders a labelled unit with the publisher and slot, and asks AdSense to fill it once', () => {
    window.adsbygoogle = [];
    const fixture = render('1234567890');
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.ad-slot__label')?.textContent?.trim()).toBe('Advertisement');
    const unit = el.querySelector('ins.adsbygoogle')!;
    expect(unit).toBeTruthy();
    expect(unit.getAttribute('data-ad-client')).toBe('ca-pub-8643064861827878');
    expect(unit.getAttribute('data-ad-slot')).toBe('1234567890');
    // No inline style: the size comes from the media-query classes.
    expect(unit.hasAttribute('style')).toBe(false);
    expect(window.adsbygoogle).toHaveLength(1);
  });

  it('skips hydration on its host element', () => {
    const el = render('1234567890').nativeElement as HTMLElement;
    expect(el.hasAttribute('ngSkipHydration')).toBe(true);
  });

  it.each([
    [320, 320, 100],
    [499, 320, 100],
    [500, 468, 60],
    [799, 468, 60],
    [800, 728, 90],
    [1440, 728, 90],
  ])(
    'at %ipx wide the unit is %ix%i and the wrapper reserves exactly its height',
    (viewport, width, height) => {
      render('1234567890');
      const css = stylesAt(adCss(), viewport);
      expect(css['.ad-slot__unit']['width']).toBe(`${width}px`);
      expect(css['.ad-slot__unit']['height']).toBe(`${height}px`);
      expect(css['.ad-slot__box']['min-height']).toBe(`${height}px`);
    },
  );
});
