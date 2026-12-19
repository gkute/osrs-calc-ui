import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { GuidesIndex } from './guides-index';

describe('GuidesIndex', () => {
  it('has one h1 and links to the three guides', async () => {
    await TestBed.configureTestingModule({
      imports: [GuidesIndex],
      providers: [provideRouter([])],
    }).compileComponents();
    const fixture = TestBed.createComponent(GuidesIndex);
    await fixture.whenStable();
    const el: HTMLElement = fixture.nativeElement;
    expect(el.querySelectorAll('h1').length).toBe(1);
    expect(
      Array.from(el.querySelectorAll('a.link-card')).map((a) => a.getAttribute('href')),
    ).toEqual(['/guides/prayer-altar-xp', '/guides/farming-patches', '/guides/skilling-outfits']);
  });
});
