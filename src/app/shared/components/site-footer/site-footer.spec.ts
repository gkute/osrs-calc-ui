import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { environment } from '../../../../environments/environment';
import { dataUpdatedDate } from '../../../core/data/site-nav';
import { SiteFooter } from './site-footer';

describe('SiteFooter', () => {
  let el: HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SiteFooter],
      providers: [provideRouter([])],
    }).compileComponents();
    const fixture = TestBed.createComponent(SiteFooter);
    fixture.detectChanges();
    el = fixture.nativeElement;
  });

  const hrefs = () => Array.from(el.querySelectorAll('a')).map((a) => a.getAttribute('href'));

  it('renders one footer landmark and a labelled footer nav', () => {
    expect(el.querySelectorAll('footer').length).toBe(1);
    expect(el.querySelector('nav')?.getAttribute('aria-label')).toBe('Footer');
  });

  it('links to all 18 calculators with real hrefs', () => {
    expect(el.querySelectorAll('a[href^="/skills/"]').length).toBe(18);
  });

  it('links to the policy and information pages', () => {
    for (const href of ['/about', '/contact', '/privacy', '/terms', '/xp-table', '/faq']) {
      expect(hrefs()).toContain(href);
    }
  });

  it('shows the Jagex non-affiliation line, the sources, the data date and the version', () => {
    const text = el.textContent ?? '';
    expect(text).toContain(
      'Old School RuneScape is a trademark of Jagex Ltd. This is a fan-made tool, not affiliated with or endorsed by Jagex.',
    );
    expect(text).toContain('OSRS Wiki');
    expect(text).toContain(`Data updated ${dataUpdatedDate}`);
    expect(text).toContain(`Version ${environment.version}`);
    expect(el.querySelector('time')?.getAttribute('datetime')).toMatch(/^\d{4}-\d{2}-\d{2}T/);
  });
});
