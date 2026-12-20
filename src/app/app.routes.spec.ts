import { TestBed } from '@angular/core/testing';
import { provideHttpClient, withXhr } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TitleStrategy, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { routes } from './app.routes';
import { NotFound } from './features/not-found/not-found';
import { SkillCalculator } from './features/skills/skill-calculator/skill-calculator';
import { SeoTitleStrategy } from './core/seo/seo-title.strategy';
import { SkillSnapshotStore } from './core/services/skill-snapshot.store';

describe('app routes', () => {
  let harness: RouterTestingHarness;

  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter(routes),
        provideHttpClient(withXhr()),
        provideHttpClientTesting(),
        { provide: TitleStrategy, useClass: SeoTitleStrategy },
      ],
    });
    harness = await RouterTestingHarness.create();
  });

  it('/skills/mining resolves the snapshot and renders the calculator with a canonical URL', async () => {
    const component = await harness.navigateByUrl('/skills/mining?level=50&xp=101333');
    expect(component).toBeInstanceOf(SkillCalculator);
    expect(TestBed.inject(SkillSnapshotStore).has('mining')).toBe(true);
    expect(document.title).toContain('Mining');
    expect(document.head.querySelector('link[rel="canonical"]')?.getAttribute('href')).toBe(
      'https://osrscalctool.com/skills/mining',
    );
    expect(document.head.querySelector('meta[name="robots"]')).toBeNull();
    const rows = (harness.routeNativeElement as HTMLElement).querySelectorAll('tbody tr');
    expect(rows.length).toBeGreaterThanOrEqual(38);
  });

  it('/skills/mining makes no /skills API request, and still requests prices', async () => {
    await harness.navigateByUrl('/skills/mining?level=50&xp=101333');
    await harness.fixture.whenStable();
    harness.detectChanges();
    const http = TestBed.inject(HttpTestingController);

    const skillRequests = http.match((req) => req.url.includes('/skills/'));
    expect(skillRequests.map((r) => r.request.url)).toEqual([]);

    const priceRequests = http.match((req) => req.url.includes('/prices/batch'));
    expect(priceRequests.length).toBeGreaterThan(0);
  });

  it('/skills/nope renders the not-found page with noindex', async () => {
    const component = await harness.navigateByUrl('/skills/nope');
    expect(component).toBeInstanceOf(NotFound);
    expect(document.head.querySelector('meta[name="robots"]')?.getAttribute('content')).toBe(
      'noindex',
    );
  });

  it('a calculator-less hiscore skill such as /skills/attack is not found', async () => {
    expect(await harness.navigateByUrl('/skills/attack')).toBeInstanceOf(NotFound);
  });

  it('/nope renders the not-found page instead of redirecting home', async () => {
    const component = await harness.navigateByUrl('/nope');
    expect(component).toBeInstanceOf(NotFound);
    expect(TestBed.inject(TitleStrategy)).toBeInstanceOf(SeoTitleStrategy);
  });

  it('/not-found renders the not-found page', async () => {
    expect(await harness.navigateByUrl('/not-found')).toBeInstanceOf(NotFound);
  });
});

describe('content routes', () => {
  let harness: RouterTestingHarness;

  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter(routes),
        provideHttpClient(withXhr()),
        provideHttpClientTesting(),
        { provide: TitleStrategy, useClass: SeoTitleStrategy },
      ],
    });
    harness = await RouterTestingHarness.create();
  });

  const cases: [string, string][] = [
    ['/', 'app-home'],
    ['/skills', 'app-skills-index'],
    ['/xp-calculator', 'app-xp-calculator'],
    ['/xp-table', 'app-xp-table'],
    ['/guides', 'app-guides-index'],
    ['/guides/prayer-altar-xp', 'app-prayer-altar-xp'],
    ['/guides/farming-patches', 'app-farming-patches'],
    ['/guides/skilling-outfits', 'app-skilling-outfits'],
    ['/faq', 'app-faq'],
    ['/about', 'app-about'],
    ['/contact', 'app-contact'],
    ['/privacy', 'app-privacy'],
    ['/terms', 'app-terms'],
  ];

  it.each(cases)(
    '%s renders <%s> with its own title, description and canonical',
    async (url, tag) => {
      await harness.navigateByUrl(url);
      expect((harness.routeNativeElement as HTMLElement).tagName.toLowerCase()).toBe(tag);
      expect(document.title.length).toBeGreaterThan(10);
      expect(
        document.head.querySelector('meta[name="description"]')?.getAttribute('content'),
      ).toBeTruthy();
      expect(document.head.querySelector('link[rel="canonical"]')?.getAttribute('href')).toBe(
        url === '/' ? 'https://osrscalctool.com/' : `https://osrscalctool.com${url}`,
      );
      expect(document.head.querySelector('meta[name="robots"]')).toBeNull();
    },
  );

  it('gives every content route a distinct title and description', async () => {
    const titles = new Set<string>();
    const descriptions = new Set<string>();
    for (const [url] of cases) {
      await harness.navigateByUrl(url);
      titles.add(document.title);
      descriptions.add(
        document.head.querySelector('meta[name="description"]')?.getAttribute('content') ?? '',
      );
    }
    expect(titles.size).toBe(cases.length);
    expect(descriptions.size).toBe(cases.length);
  });

  it('declares WebSite JSON-LD on the home page only', async () => {
    await harness.navigateByUrl('/');
    expect(document.head.querySelector('script#seo-jsonld')?.textContent).toContain('"WebSite"');
    await harness.navigateByUrl('/faq');
    expect(document.head.querySelector('script#seo-jsonld')).toBeNull();
  });

  it('loads the snapshots a guide needs before it renders', async () => {
    await harness.navigateByUrl('/guides/prayer-altar-xp');
    expect(TestBed.inject(SkillSnapshotStore).has('prayer')).toBe(true);
    await harness.navigateByUrl('/guides/skilling-outfits');
    const store = TestBed.inject(SkillSnapshotStore);
    for (const slug of ['firemaking', 'fishing', 'mining', 'smithing', 'woodcutting']) {
      expect(store.has(slug), slug).toBe(true);
    }
  });

  it('keeps /skills/nope not found even though /skills exists', async () => {
    expect(await harness.navigateByUrl('/skills/nope')).toBeInstanceOf(NotFound);
    expect(await harness.navigateByUrl('/guides/nope')).toBeInstanceOf(NotFound);
  });
});
