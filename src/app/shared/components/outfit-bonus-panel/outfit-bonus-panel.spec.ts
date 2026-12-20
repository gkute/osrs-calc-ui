import { TestBed } from '@angular/core/testing';
import { SkillSnapshotStore } from '../../../core/services/skill-snapshot.store';
import { OutfitBonusPanel } from './outfit-bonus-panel';

function render(withOutfit = true) {
  TestBed.inject(SkillSnapshotStore).set({
    skill: 'mining',
    actions: [],
    quests: [],
    outfit: withOutfit
      ? {
          outfitName: 'Prospector',
          fullSetBonusPercent: 0.5,
          pieces: [
            { name: 'Helmet', bonusPercent: 0.4 },
            { name: 'Jacket', bonusPercent: 0.8 },
          ],
        }
      : null,
  });
  const fixture = TestBed.createComponent(OutfitBonusPanel);
  fixture.componentRef.setInput('skillName', 'mining');
  fixture.detectChanges();
  return fixture;
}

describe('OutfitBonusPanel', () => {
  it('is a native, open details panel with a labelled tick box per piece and no heading or inline style', () => {
    const el = render().nativeElement as HTMLElement;
    const details = el.querySelector('details.panel')!;
    expect(details.hasAttribute('open')).toBe(true);
    expect(details.querySelector(':scope > summary')?.textContent).toContain('Prospector bonus');
    expect(el.querySelectorAll('label input[type="checkbox"]').length).toBe(2);
    expect(el.querySelector('h1, h2, h3, h4, h5, h6')).toBeNull();
    expect(el.querySelector('[style]')).toBeNull();
  });

  it('emits the XP multiplier as pieces are ticked, with the set bonus once all are', () => {
    const fixture = render();
    const emitted: number[] = [];
    fixture.componentInstance.bonusChange.subscribe((value: number) => emitted.push(value));
    const boxes = (fixture.nativeElement as HTMLElement).querySelectorAll<HTMLInputElement>(
      'input[type="checkbox"]',
    );
    boxes[0].click();
    boxes[1].click();
    fixture.detectChanges();
    expect(emitted[0]).toBeCloseTo(1.004);
    // 0.4 + 0.8 + 0.5 set bonus.
    expect(emitted[1]).toBeCloseTo(1.017);
    expect((fixture.nativeElement as HTMLElement).querySelector('summary')?.textContent).toContain(
      '+1.7% XP',
    );
  });

  it('renders nothing for a skill without an outfit', () => {
    const el = render(false).nativeElement as HTMLElement;
    expect(el.querySelector('details')).toBeNull();
  });
});
