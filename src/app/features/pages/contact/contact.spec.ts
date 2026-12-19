import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { siteConfig } from '../../../core/seo/site.config';
import { Contact } from './contact';

describe('Contact', () => {
  let el: HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Contact],
      providers: [provideRouter([])],
    }).compileComponents();
    const fixture = TestBed.createComponent(Contact);
    await fixture.whenStable();
    el = fixture.nativeElement;
  });

  it('links to the public issue tracker', () => {
    expect(el.querySelectorAll('h1').length).toBe(1);
    expect(el.querySelector(`a[href="${siteConfig.issuesUrl}"]`)).toBeTruthy();
  });

  it('renders no mailto link while contactEmail is empty', () => {
    expect(siteConfig.contactEmail).toBe('');
    expect(el.querySelector('a[href^="mailto:"]')).toBeNull();
    expect(el.textContent).not.toContain('@');
  });
});
