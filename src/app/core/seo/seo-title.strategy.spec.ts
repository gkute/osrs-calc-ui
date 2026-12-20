import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, RouterStateSnapshot } from '@angular/router';
import { DEFAULT_DESCRIPTION, RouteSeo, SeoTitleStrategy } from './seo-title.strategy';
import { SeoData, SeoService } from './seo.service';
import { siteConfig } from './site.config';

type Node = { data?: { seo?: RouteSeo }; child?: Node };

/** A minimal router state: a chain of routes, each optionally carrying `data.seo`. */
function state(url: string, root: Node): RouterStateSnapshot {
  const toSnapshot = (n: Node): ActivatedRouteSnapshot =>
    ({
      data: n.data ?? {},
      get firstChild() {
        return n.child ? toSnapshot(n.child) : null;
      },
    }) as unknown as ActivatedRouteSnapshot;
  return { url, root: toSnapshot(root) } as RouterStateSnapshot;
}

describe('SeoTitleStrategy', () => {
  let strategy: SeoTitleStrategy;
  let update: ReturnType<typeof vi.fn>;

  /** `buildTitle` reads a router-private symbol key, so the resolved route title is stubbed. */
  const withRouteTitle = (title: string | undefined) =>
    vi.spyOn(strategy, 'buildTitle').mockReturnValue(title);

  const applied = (): SeoData => update.mock.calls.at(-1)![0];

  beforeEach(() => {
    update = vi.fn();
    TestBed.configureTestingModule({ providers: [{ provide: SeoService, useValue: { update } }] });
    strategy = TestBed.inject(SeoTitleStrategy);
  });

  it('falls back to the default site title when no route sets a title', () => {
    withRouteTitle(undefined);
    strategy.updateTitle(state('/', { child: {} }));
    expect(applied().title).toBe(`${siteConfig.siteName} - Old School RuneScape Skill Calculators`);
    expect(applied().path).toBe('/');
  });

  it('suffixes the route title with the site name', () => {
    withRouteTitle('FAQ');
    strategy.updateTitle(state('/faq', { child: {} }));
    expect(applied().title).toBe(`FAQ | ${siteConfig.siteName}`);
  });

  it('does not suffix a title that already contains the site name', () => {
    const title = `${siteConfig.siteName} - Home`;
    withRouteTitle(title);
    strategy.updateTitle(state('/', { child: {} }));
    expect(applied().title).toBe(title);
  });

  it('uses the deepest child route data.seo', () => {
    const seo: RouteSeo = {
      description: 'Deep description',
      robots: 'noindex',
      jsonLd: { '@type': 'WebPage' },
    };
    withRouteTitle('B');
    strategy.updateTitle(
      state('/a/b', {
        data: { seo: { description: 'Root description' } },
        child: { data: { seo: { description: 'Middle description' } }, child: { data: { seo } } },
      }),
    );
    expect(applied()).toMatchObject({
      description: 'Deep description',
      robots: 'noindex',
      jsonLd: { '@type': 'WebPage' },
      path: '/a/b',
    });
  });

  it('applies the default description when the deepest route has no seo data', () => {
    withRouteTitle('X');
    strategy.updateTitle(state('/x', { data: { seo: { description: 'Root only' } }, child: {} }));
    expect(applied().description).toBe(DEFAULT_DESCRIPTION);
    expect(applied().robots).toBeUndefined();
    expect(applied().jsonLd).toBeUndefined();
  });
});
