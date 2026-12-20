import { TestBed } from '@angular/core/testing';
import { Icon, IconName } from './icon';

const names: IconName[] = [
  'chevron-right',
  'chevron-down',
  'check',
  'close',
  'menu',
  'sun',
  'moon',
  'monitor',
  'sparkle',
  'arrow-up',
  'arrow-down',
  'sort',
  'lock',
  'search',
  'alert',
  'info',
  'external',
];

describe('Icon', () => {
  it.each(names)('renders a decorative svg with drawn content for "%s"', (name) => {
    const fixture = TestBed.createComponent(Icon);
    fixture.componentRef.setInput('name', name);
    fixture.detectChanges();
    const svg = (fixture.nativeElement as HTMLElement).querySelector('svg')!;
    expect(svg.getAttribute('aria-hidden')).toBe('true');
    expect(svg.querySelectorAll('path, circle, rect').length).toBeGreaterThan(0);
  });

  it('draws different shapes for different icons', () => {
    const markup = names.map((name) => {
      const fixture = TestBed.createComponent(Icon);
      fixture.componentRef.setInput('name', name);
      fixture.detectChanges();
      return (fixture.nativeElement as HTMLElement)
        .querySelector('svg')!
        .innerHTML.replace(/<!--.*?-->/g, '');
    });
    expect(new Set(markup).size).toBe(names.length);
  });
});
