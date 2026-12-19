import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { App } from './app';

describe('App', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [provideRouter([])],
    }).compileComponents();
  });

  it('should create the app', () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance;
    expect(app).toBeTruthy();
  });

  it('renders the shell landmarks: skip link, header, nav, main, router outlet and footer', () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement;
    expect(el.querySelector('a.skip-link')?.getAttribute('href')).toBe('#main');
    expect(el.querySelectorAll('header').length).toBe(1);
    expect(el.querySelectorAll('main#main').length).toBe(1);
    expect(el.querySelectorAll('footer').length).toBe(1);
    expect(el.querySelectorAll('nav').length).toBeGreaterThanOrEqual(1);
    expect(el.querySelector('main router-outlet')).toBeTruthy();
    // The old settings modal is gone, and ad slots belong to pages, not to the shell.
    expect(el.querySelector('.settings-panel, app-ad-slot')).toBeNull();
  });

  it('puts the skip link first in the document order', () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    const first = (fixture.nativeElement as HTMLElement).querySelector('a, button');
    expect(first?.classList).toContain('skip-link');
  });
});
