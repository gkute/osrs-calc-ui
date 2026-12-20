import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { About } from './about';

describe('About', () => {
  it('has one h1, names the data sources and does not invent an operator', async () => {
    await TestBed.configureTestingModule({
      imports: [About],
      providers: [provideRouter([])],
    }).compileComponents();
    const fixture = TestBed.createComponent(About);
    await fixture.whenStable();
    const el: HTMLElement = fixture.nativeElement;
    const text = el.textContent?.replace(/\s+/g, ' ') ?? '';
    expect(el.querySelectorAll('h1').length).toBe(1);
    for (const source of [
      'official Old School RuneScape hiscores',
      'OSRS Wiki real-time prices API',
      'Skill icons come from the OSRS Wiki',
    ]) {
      expect(text).toContain(source);
    }
    expect(text).toContain('operator of osrscalctool.com');
    expect(text).toContain('not affiliated with or endorsed by Jagex');
    expect(text).toContain('18 skill calculators');
  });
});
