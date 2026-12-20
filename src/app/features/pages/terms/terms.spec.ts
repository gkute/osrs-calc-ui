import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Terms } from './terms';

describe('Terms', () => {
  it('has one h1, the trademark line, and no invented jurisdiction', async () => {
    await TestBed.configureTestingModule({
      imports: [Terms],
      providers: [provideRouter([])],
    }).compileComponents();
    const fixture = TestBed.createComponent(Terms);
    await fixture.whenStable();
    const el: HTMLElement = fixture.nativeElement;
    const text = el.textContent?.replace(/\s+/g, ' ') ?? '';
    expect(el.querySelectorAll('h1').length).toBe(1);
    expect(text).toContain(
      'Old School RuneScape is a trademark of Jagex Ltd. This is a fan-made tool, not affiliated with or endorsed by Jagex.',
    );
    expect(text).not.toMatch(/governed by|governing law|courts of/i);
    expect(el.querySelector('ins.adsbygoogle')).toBeNull();
  });
});
