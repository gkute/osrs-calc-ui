import { TestBed } from '@angular/core/testing';
import { PlayerStateService } from '../../../core/services/player-state.service';
import { QuestPanel } from './quest-panel';

function render(quests: string[], startOpen?: boolean) {
  const fixture = TestBed.createComponent(QuestPanel);
  fixture.componentRef.setInput('quests', quests);
  if (startOpen !== undefined) fixture.componentRef.setInput('startOpen', startOpen);
  fixture.detectChanges();
  return fixture;
}

describe('QuestPanel', () => {
  beforeEach(() => TestBed.inject(PlayerStateService).clear());

  it('is a native details element with a summary, open to begin with so the row tags point at ticks in view', () => {
    const el = render(['Quest A', 'Quest B']).nativeElement as HTMLElement;
    const details = el.querySelector('details.panel')!;
    expect(details).toBeTruthy();
    expect(details.hasAttribute('open')).toBe(true);
    expect(details.querySelector(':scope > summary')?.textContent).toContain('Completed Quests');
    expect(el.querySelectorAll('input[type="checkbox"]').length).toBe(2);
    expect(el.querySelector('[style]')).toBeNull();
  });

  it('can start closed when asked to', () => {
    const el = render(['Quest A'], false).nativeElement as HTMLElement;
    expect(el.querySelector('details.panel')!.hasAttribute('open')).toBe(false);
  });

  it('renders nothing when the skill has no quests', () => {
    const el = render([]).nativeElement as HTMLElement;
    expect(el.querySelector('details')).toBeNull();
  });

  it('counts only the ticked quests listed here and toggles through the player state', () => {
    const state = TestBed.inject(PlayerStateService);
    state.toggleQuest('Elsewhere');
    const fixture = render(['Quest A', 'Quest B']);
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.panel__meta')?.textContent?.trim()).toBe('0/2 completed');

    el.querySelector<HTMLInputElement>('input[type="checkbox"]')!.click();
    fixture.detectChanges();
    expect(state.completedQuests().has('Quest A')).toBe(true);
    expect(el.querySelector('.panel__meta')?.textContent?.trim()).toBe('1/2 completed');
  });
});
