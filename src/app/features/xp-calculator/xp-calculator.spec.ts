import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { PlayerStateService } from '../../core/services/player-state.service';
import { getLevelForXp, getXpForLevel } from '../../core/xp/xp-table';
import { XpCalculator } from './xp-calculator';

describe('XpCalculator', () => {
  let harness: RouterTestingHarness;

  beforeEach(async () => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideRouter([{ path: 'xp-calculator', component: XpCalculator }])],
    });
    harness = await RouterTestingHarness.create();
  });

  const open = async (url = '/xp-calculator') => {
    const component = await harness.navigateByUrl(url, XpCalculator);
    harness.detectChanges();
    return component;
  };
  const el = () => harness.routeNativeElement as HTMLElement;
  const input = (id: string) => el().querySelector<HTMLInputElement>(`#${id}`)!;
  const set = (id: string, value: string) => {
    const field = input(id);
    field.value = value;
    field.dispatchEvent(new Event('change'));
    harness.detectChanges();
  };
  const needed = () => el().querySelector('.result__value')?.textContent?.trim();

  it('has one h1, a label for every control and defaults to level 1 to 2', async () => {
    await open();
    expect(el().querySelectorAll('h1').length).toBe(1);
    for (const control of Array.from(el().querySelectorAll('input, select'))) {
      expect(el().querySelector(`label[for="${control.id}"]`), control.id).toBeTruthy();
    }
    expect(needed()).toBe('83');
  });

  it('offers every hiscore skill except Overall', async () => {
    await open();
    const options = Array.from(el().querySelectorAll('#xpc-skill option')).map((o) =>
      o.textContent?.trim(),
    );
    expect(options).toContain('Attack');
    expect(options).toContain('Slayer');
    expect(options).not.toContain('Overall');
    expect(options.length).toBe(1 + 24);
  });

  it('computes the XP gap from level inputs', async () => {
    await open();
    set('xpc-target-level', '99');
    expect(needed()).toBe('13,034,431');
    set('xpc-level', '50');
    expect(needed()).toBe((getXpForLevel(99) - getXpForLevel(50)).toLocaleString('en-US'));
  });

  it('keeps the goal above the starting point and never shows a negative gap', async () => {
    await open();
    set('xpc-target-level', '10');
    set('xpc-level', '40');
    expect(Number(input('xpc-target-level').value)).toBeGreaterThan(40);
    expect(needed()).not.toContain('-');
  });

  it('accepts ?skill=&level=&xp= and links calculator skills to their calculator', async () => {
    await open('/xp-calculator?skill=mining&level=50&xp=101333');
    expect(input('xpc-skill').value).toBe('mining');
    expect(input('xpc-level').value).toBe('50');
    expect(input('xpc-xp').value).toBe('101333');
    const link = el().querySelector<HTMLAnchorElement>('.result__next a')!;
    expect(link.getAttribute('href')).toBe('/skills/mining?level=50&xp=101333');
  });

  it('derives the XP from a level-only query and the level from an XP-only query', async () => {
    await open('/xp-calculator?level=60');
    expect(input('xpc-xp').value).toBe(String(getXpForLevel(60)));
    await open('/xp-calculator?xp=101333');
    expect(input('xpc-level').value).toBe('50');
  });

  it('points a combat skill at the calculators index instead of a missing calculator', async () => {
    await open('/xp-calculator?skill=attack&level=70&xp=737627');
    const link = el().querySelector<HTMLAnchorElement>('.result__next a')!;
    expect(link.getAttribute('href')).toBe('/skills');
    expect(el().querySelector('#xpc-result-heading')?.textContent).toBe('Attack XP needed');
  });

  it('ignores an unknown skill and out-of-range numbers', async () => {
    await open('/xp-calculator?skill=nope&level=9999&xp=999999999999');
    expect(input('xpc-skill').value).toBe('');
    expect(Number(input('xpc-level').value)).toBeLessThanOrEqual(127);
    expect(Number(input('xpc-xp').value)).toBeLessThanOrEqual(200_000_000);
  });

  it('starts from the looked-up player when only the skill is given', async () => {
    TestBed.inject(PlayerStateService).setPlayer('Test', [
      { skillName: 'Slayer', rank: 5, level: 70, experience: 737_627 },
    ]);
    await open('/xp-calculator?skill=slayer');
    expect(input('xpc-level').value).toBe('70');
    expect(input('xpc-xp').value).toBe('737627');
  });

  describe('level and XP that disagree', () => {
    const fmt = (n: number) => n.toLocaleString('en-US');

    it('takes the level from the XP when a link carries both (99 beside 50,000,000 XP)', async () => {
      await open('/xp-calculator?skill=attack&level=99&xp=50000000');
      expect(getLevelForXp(50_000_000)).toBe(112);
      expect(input('xpc-level').value).toBe('112');
      expect(input('xpc-xp').value).toBe('50000000');
      expect(input('xpc-target-level').value).toBe('113');
      expect(input('xpc-target-xp').value).toBe(String(getXpForLevel(113)));
      expect(needed()).toBe(fmt(getXpForLevel(113) - 50_000_000));
      expect(needed()).not.toBe('0');
    });

    it('does the same for a maxed player loaded from the hiscores', async () => {
      TestBed.inject(PlayerStateService).setPlayer('Test', [
        { skillName: 'Attack', rank: 1, level: 99, experience: 50_000_000 },
      ]);
      await open('/xp-calculator?skill=attack');
      expect(input('xpc-level').value).toBe('112');
      expect(input('xpc-target-level').value).toBe('113');
      expect(needed()).toBe(fmt(getXpForLevel(113) - 50_000_000));
    });

    it('lets the XP win over a lower level in a crafted link (?level=50&xp=10)', async () => {
      await open('/xp-calculator?level=50&xp=10');
      expect(input('xpc-level').value).toBe('1');
      expect(input('xpc-xp').value).toBe('10');
      expect(input('xpc-target-level').value).toBe('2');
      expect(needed()).toBe(fmt(getXpForLevel(2) - 10));
    });

    it('uses the supplied level only when there is no XP', async () => {
      await open('/xp-calculator?level=50');
      expect(input('xpc-level').value).toBe('50');
      expect(input('xpc-xp').value).toBe(String(getXpForLevel(50)));
    });

    it('keeps the target at the top level when the XP is at the 200M cap', async () => {
      await open('/xp-calculator?level=10&xp=200000000');
      expect(input('xpc-level').value).toBe('127');
      expect(input('xpc-xp').value).toBe('200000000');
      expect(input('xpc-target-level').value).toBe('127');
      expect(needed()).toBe('0');
    });

    it('reads exponent notation like a number box does (1e3 is 1000, not 1)', async () => {
      await open('/xp-calculator?xp=1e3');
      expect(input('xpc-xp').value).toBe('1000');
      set('xpc-target-xp', '2e4');
      expect(input('xpc-target-xp').value).toBe('20000');
      set('xpc-target-xp', '1e999');
      expect(input('xpc-target-xp').value).toBe('20000');
    });
  });

  it('links the range hint to the inputs and announces only the result figure', async () => {
    await open();
    for (const id of ['xpc-level', 'xpc-xp', 'xpc-target-level', 'xpc-target-xp']) {
      expect(input(id).getAttribute('aria-describedby'), id).toBe('xpc-range-hint');
    }
    expect(el().querySelector('#xpc-range-hint')).toBeTruthy();
    const live = Array.from(el().querySelectorAll('[aria-live]'));
    expect(live.length).toBe(1);
    expect(live[0].classList.contains('result__figure')).toBe(true);
  });

  it('exposes progress as a progressbar with a name and a value', async () => {
    await open('/xp-calculator?level=50&xp=101333');
    set('xpc-target-xp', '202666');
    const bar = el().querySelector('[role="progressbar"]')!;
    expect(bar.getAttribute('aria-label')).toBeTruthy();
    expect(Number(bar.getAttribute('aria-valuenow'))).toBeCloseTo(50, 0);
  });

  describe('typed values', () => {
    it('clamps an out-of-range level and writes the clamped value back into the box', async () => {
      await open();
      set('xpc-level', '150');
      expect(input('xpc-level').value).toBe('127');
      expect(input('xpc-xp').value).toBe('200000000');
      set('xpc-level', '0');
      expect(input('xpc-level').value).toBe('1');
      expect(input('xpc-xp').value).toBe('0');
    });

    it('writes back even when the clamped value equals the value already held', async () => {
      await open();
      set('xpc-target-level', '127');
      expect(input('xpc-target-level').value).toBe('127');
      set('xpc-target-level', '500');
      expect(input('xpc-target-level').value).toBe('127');
      expect(needed()).toBe((200_000_000).toLocaleString('en-US'));
    });

    it('clamps XP below 0 and above the cap, in the box and in the answer', async () => {
      await open();
      set('xpc-target-xp', '999999999');
      expect(input('xpc-target-xp').value).toBe('200000000');
      expect(input('xpc-target-level').value).toBe('127');
      set('xpc-target-xp', '999999999');
      expect(input('xpc-target-xp').value).toBe('200000000');
      set('xpc-xp', '-5');
      expect(input('xpc-xp').value).toBe('0');
      expect(needed()).toBe((200_000_000).toLocaleString('en-US'));
    });

    it('puts the previous value back for empty or non-numeric input', async () => {
      await open();
      set('xpc-target-level', '50');
      const before = needed();
      for (const id of ['xpc-level', 'xpc-xp', 'xpc-target-level', 'xpc-target-xp']) {
        const held = input(id).value;
        set(id, '');
        expect(input(id).value, id).toBe(held);
        set(id, 'abc');
        expect(input(id).value, id).toBe(held);
      }
      expect(needed()).toBe(before);
    });

    it('turns a decimal into the whole number it was read as', async () => {
      await open();
      set('xpc-target-level', '60.7');
      expect(input('xpc-target-level').value).toBe('60');
    });
  });
});
