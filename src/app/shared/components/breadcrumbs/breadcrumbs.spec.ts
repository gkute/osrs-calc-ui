import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Breadcrumbs, Crumb, breadcrumbJsonLd } from './breadcrumbs';

const crumbs: Crumb[] = [
  { label: 'Home', path: '/' },
  { label: 'Calculators', path: '/skills' },
  { label: 'Mining', path: '/skills/mining' },
];

describe('Breadcrumbs', () => {
  const scripts = () => document.head.querySelectorAll('script[data-breadcrumbs]');

  beforeEach(async () => {
    document.head.querySelectorAll('script[data-breadcrumbs]').forEach((s) => s.remove());
    await TestBed.configureTestingModule({
      imports: [Breadcrumbs],
      providers: [provideRouter([])],
    }).compileComponents();
  });

  function render(items: Crumb[] = crumbs) {
    const fixture = TestBed.createComponent(Breadcrumbs);
    fixture.componentRef.setInput('items', items);
    fixture.detectChanges();
    return fixture;
  }

  it('renders a labelled nav with links, and the last crumb as the current page', () => {
    const el: HTMLElement = render().nativeElement;
    expect(el.querySelector('nav')?.getAttribute('aria-label')).toBe('Breadcrumb');
    expect(Array.from(el.querySelectorAll('a')).map((a) => a.getAttribute('href'))).toEqual([
      '/',
      '/skills',
    ]);
    const current = el.querySelector('[aria-current="page"]');
    expect(current?.textContent).toBe('Mining');
    expect(current?.closest('a')).toBeNull();
  });

  it('builds a BreadcrumbList with absolute URLs and positions', () => {
    const ld = breadcrumbJsonLd(crumbs) as { itemListElement: Record<string, unknown>[] };
    expect(ld).toMatchObject({ '@type': 'BreadcrumbList' });
    expect(ld.itemListElement.map((i) => [i['position'], i['name'], i['item']])).toEqual([
      [1, 'Home', 'https://osrscalctool.com/'],
      [2, 'Calculators', 'https://osrscalctool.com/skills'],
      [3, 'Mining', 'https://osrscalctool.com/skills/mining'],
    ]);
  });

  it('publishes one JSON-LD script in the head and removes it on destroy', () => {
    const fixture = render();
    expect(scripts().length).toBe(1);
    expect(JSON.parse(scripts()[0].textContent ?? '')['@type']).toBe('BreadcrumbList');
    fixture.destroy();
    expect(scripts().length).toBe(0);
  });

  it('replaces a stale script left by the prerendered page instead of duplicating it', () => {
    const stale = document.createElement('script');
    stale.setAttribute('data-breadcrumbs', '');
    document.head.appendChild(stale);
    render();
    expect(scripts().length).toBe(1);
    expect(document.head.contains(stale)).toBe(false);
  });

  it('keeps the next page script when the previous page is destroyed afterwards', () => {
    const first = render();
    const second = render([
      { label: 'Home', path: '/' },
      { label: 'FAQ', path: '/faq' },
    ]);
    first.destroy();
    expect(scripts().length).toBe(1);
    expect(scripts()[0].textContent).toContain('FAQ');
    second.destroy();
    expect(scripts().length).toBe(0);
  });
});
