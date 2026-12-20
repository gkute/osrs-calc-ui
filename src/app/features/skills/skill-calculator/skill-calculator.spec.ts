import { PLATFORM_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient, withXhr } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { BehaviorSubject } from 'rxjs';
import { ImageService } from '../../../core/services/image.service';
import { RouterTestingHarness } from '@angular/router/testing';
import { routes } from '../../../app.routes';
import { loadSkillSnapshot } from '../../../core/data/skill-snapshot.loader';
import { PlayerStateService } from '../../../core/services/player-state.service';
import { getXpForLevel } from '../../../core/xp/xp-table';
import { SkillCalculator } from './skill-calculator';

describe('SkillCalculator', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SkillCalculator],
      providers: [provideRouter([])],
    }).compileComponents();
  });

  it('should create', () => {
    const fixture = TestBed.createComponent(SkillCalculator);
    expect(fixture.componentInstance).toBeTruthy();
  });

  it('hides the skill badge (keeping its space) until the icon has loaded, then shows the icon', () => {
    const fixture = TestBed.createComponent(SkillCalculator);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const badge = el.querySelector('.skill-badge')!;
    expect(badge.classList.contains('skill-badge--pending')).toBe(true);
    expect(badge.querySelector('img')).toBeNull();

    fixture.componentInstance.skillIconUri.set('data:image/png;base64,AAAA');
    fixture.detectChanges();
    expect(badge.classList.contains('skill-badge--pending')).toBe(false);
    expect(badge.querySelector('img')?.getAttribute('src')).toBe('data:image/png;base64,AAAA');
  });
});

describe('SkillCalculator skill icon', () => {
  const flush = () => new Promise((resolve) => setTimeout(resolve));

  function setup(platform: 'browser' | 'server' = 'browser') {
    const params = new BehaviorSubject(convertToParamMap({ skill: 'mining' }));
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(withXhr()),
        provideHttpClientTesting(),
        { provide: PLATFORM_ID, useValue: platform },
        {
          provide: ActivatedRoute,
          useValue: { paramMap: params, queryParamMap: new BehaviorSubject(convertToParamMap({})) },
        },
      ],
    });
    const fixture = TestBed.createComponent(SkillCalculator);
    fixture.detectChanges();
    const badge = () => (fixture.nativeElement as HTMLElement).querySelector('.skill-badge');
    const goTo = (skill: string) => {
      params.next(convertToParamMap({ skill }));
      fixture.detectChanges();
    };
    return { fixture, badge, goTo };
  }

  afterEach(() => vi.restoreAllMocks());

  it('keeps the reserved, hidden badge while the icon is pending', () => {
    vi.spyOn(ImageService.prototype, 'getSkillIcon').mockReturnValue(new Promise(() => undefined));
    const { badge } = setup();
    expect(badge()?.classList.contains('skill-badge--pending')).toBe(true);
    expect(badge()?.querySelector('img')).toBeNull();
  });

  it('shows the icon once it has loaded', async () => {
    vi.spyOn(ImageService.prototype, 'getSkillIcon').mockResolvedValue(
      'data:image/png;base64,AAAA',
    );
    const { fixture, badge } = setup();
    await flush();
    fixture.detectChanges();
    expect(badge()?.classList.contains('skill-badge--pending')).toBe(false);
    expect(badge()?.querySelector('img')?.getAttribute('src')).toBe('data:image/png;base64,AAAA');
  });

  it('drops the badge when the request fails in the browser', async () => {
    vi.spyOn(ImageService.prototype, 'getSkillIcon').mockRejectedValue(new Error('down'));
    const { fixture, badge } = setup();
    await flush();
    fixture.detectChanges();
    expect(badge()).toBeNull();
  });

  it('drops the badge when the request returns an empty value in the browser', async () => {
    vi.spyOn(ImageService.prototype, 'getSkillIcon').mockResolvedValue('');
    const { fixture, badge } = setup();
    await flush();
    fixture.detectChanges();
    expect(badge()).toBeNull();
  });

  it('stays pending on the server, where the icon is never fetched', async () => {
    vi.spyOn(ImageService.prototype, 'getSkillIcon').mockResolvedValue('');
    const { fixture, badge } = setup('server');
    await flush();
    fixture.detectChanges();
    expect(badge()?.classList.contains('skill-badge--pending')).toBe(true);
  });

  it('resets the icon when the skill changes and ignores a late result for the previous skill', async () => {
    const pending: Record<string, (uri: string) => void> = {};
    vi.spyOn(ImageService.prototype, 'getSkillIcon').mockImplementation(
      (name) => new Promise<string>((resolve) => (pending[name] = resolve)),
    );
    const { fixture, badge, goTo } = setup();
    pending['Mining']('data:image/png;base64,MINING');
    await flush();
    fixture.detectChanges();
    expect(badge()?.querySelector('img')?.getAttribute('src')).toBe('data:image/png;base64,MINING');

    goTo('smithing');
    // The previous skill's icon does not linger while the new one loads.
    expect(badge()?.classList.contains('skill-badge--pending')).toBe(true);
    expect(badge()?.querySelector('img')).toBeNull();

    goTo('fishing');
    pending['Smithing']('data:image/png;base64,SMITHING');
    await flush();
    fixture.detectChanges();
    expect(badge()?.querySelector('img')).toBeNull();

    pending['Fishing']('data:image/png;base64,FISHING');
    await flush();
    fixture.detectChanges();
    expect(badge()?.querySelector('img')?.getAttribute('src')).toBe(
      'data:image/png;base64,FISHING',
    );
  });

  it('brings the badge back for the next skill after a failure', async () => {
    vi.spyOn(ImageService.prototype, 'getSkillIcon').mockImplementation((name) =>
      name === 'Mining' ? Promise.reject(new Error('down')) : new Promise(() => undefined),
    );
    const { fixture, badge, goTo } = setup();
    await flush();
    fixture.detectChanges();
    expect(badge()).toBeNull();
    goTo('smithing');
    expect(badge()?.classList.contains('skill-badge--pending')).toBe(true);
  });
});

describe('SkillCalculator through the router', () => {
  it('renders the overview with the same method count as the snapshot', async () => {
    TestBed.configureTestingModule({ providers: [provideRouter(routes)] });
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/skills/smithing');
    const snapshot = (await loadSkillSnapshot('smithing'))!;
    const text = (harness.routeNativeElement as HTMLElement).querySelector(
      'app-skill-overview',
    )?.textContent;
    expect(text).toContain(`${snapshot.actions.length} training methods`);
    const el = harness.routeNativeElement as HTMLElement;
    expect(el.querySelectorAll('h1').length).toBe(1);
    expect(el.querySelector('h1')?.textContent?.trim()).toBe('OSRS Smithing Calculator');
    expect(el.querySelector('nav[aria-label="Breadcrumb"]')).toBeTruthy();
  });

  const open = async (url: string) => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [provideRouter(routes)] });
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl(url);
    harness.detectChanges();
    return harness.routeNativeElement as HTMLElement;
  };
  const before = (a: Element | null, b: Element | null) =>
    !!a && !!b && !!(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);

  it('orders the page: breadcrumbs, h1, goal card, panels, table, then the overview', async () => {
    const el = await open('/skills/mining');
    const parts = [
      'app-breadcrumbs',
      'h1',
      '.goal-card',
      '.panel-row',
      'app-skill-actions-table',
      'app-skill-overview',
    ].map((selector) => el.querySelector(selector));
    parts.forEach((part, i) => expect(part, String(i)).toBeTruthy());
    for (let i = 0; i < parts.length - 1; i++)
      expect(before(parts[i], parts[i + 1]), String(i)).toBe(true);
  });

  it('has no Back to Hiscores button, no inline style attribute and no old click-div panels', async () => {
    const el = await open('/skills/mining');
    expect(el.textContent).not.toContain('Back to Hiscores');
    expect(el.querySelector('.back-btn')).toBeNull();
    expect(el.querySelector('.collapsible-panel, .panel-toggle-header')).toBeNull();
    // The only inline style left is the progress bar's computed width.
    const styled = [...el.querySelectorAll('[style]')];
    expect(styled.every((node) => node.classList.contains('progress__fill'))).toBe(true);
  });

  it('never skips a heading level, so the outfit panel no longer puts an h4 under the h1', async () => {
    for (const slug of ['mining', 'farming', 'smithing', 'prayer']) {
      const el = await open(`/skills/${slug}`);
      let previous = 0;
      for (const heading of el.querySelectorAll('h1, h2, h3, h4, h5, h6')) {
        const level = Number(heading.tagName.slice(1));
        expect(level, `${slug}: ${heading.textContent?.trim()}`).toBeLessThanOrEqual(previous + 1);
        previous = level;
      }
    }
  });

  it('labels every goal input and shows XP needed with a progress bar', async () => {
    const el = await open('/skills/mining?level=50&xp=101333');
    for (const input of el.querySelectorAll('.goal-card input')) {
      expect(el.querySelector(`label[for="${input.id}"]`), input.id).toBeTruthy();
    }
    const needed = getXpForLevel(51) - 101333;
    // The live region announces the label along with the number.
    const figure = el.querySelector('.goal-card__figure')!;
    expect(figure.getAttribute('role')).toBe('status');
    expect(figure.querySelector('.visually-hidden')?.textContent?.trim()).toBe('XP needed:');
    expect(figure.textContent?.replace(/\s+/g, ' ').trim()).toBe(
      `XP needed: ${needed.toLocaleString('en-US')}`,
    );
    // The visible label is hidden from screen readers, so "XP needed" is read once, with the number.
    const label = el.querySelector('.goal-card__label')!;
    expect(label.textContent?.trim()).toBe('XP needed');
    expect(label.getAttribute('aria-hidden')).toBe('true');
    const result = el.querySelector('.goal-card__result')!.cloneNode(true) as HTMLElement;
    result.querySelectorAll('[aria-hidden="true"]').forEach((hidden) => hidden.remove());
    expect(result.textContent?.match(/XP needed/g)?.length).toBe(1);
    const bar = el.querySelector('[role="progressbar"]')!;
    expect(bar.getAttribute('aria-valuemin')).toBe('0');
    expect(bar.getAttribute('aria-valuemax')).toBe('100');
    expect(Number(bar.getAttribute('aria-valuenow'))).toBeGreaterThan(0);
    expect(bar.getAttribute('aria-label')).toBe('Progress to 111,945 XP');
  });

  it('lists all 18 calculators in the skills rail and marks the current one', async () => {
    const el = await open('/skills/mining');
    const links = el.querySelectorAll('nav.calc-rail a');
    expect(links.length).toBe(18);
    const current = el.querySelectorAll('nav.calc-rail a[aria-current="page"]');
    expect(current.length).toBe(1);
    expect(current[0].textContent?.trim()).toBe('Mining');
  });

  it('renders no ad unit and no ad space while the slot IDs are placeholders', async () => {
    const el = await open('/skills/mining');
    expect(el.querySelector('ins.adsbygoogle, .ad-slot')).toBeNull();
  });
});

describe('SkillCalculator goal card inputs', () => {
  let harness: RouterTestingHarness;
  const fmt = (n: number) => n.toLocaleString('en-US');

  beforeEach(() => localStorage.clear());

  const open = async (url: string) => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [provideRouter(routes)] });
    harness = await RouterTestingHarness.create();
    await harness.navigateByUrl(url);
    harness.detectChanges();
  };
  const el = () => harness.routeNativeElement as HTMLElement;
  const input = (id: string) => el().querySelector<HTMLInputElement>(`#${id}`)!;
  const set = (id: string, value: string) => {
    const field = input(id);
    field.value = value;
    field.dispatchEvent(new Event('change'));
    harness.detectChanges();
  };
  const needed = () =>
    el().querySelector('.goal-card__figure')?.textContent?.replace('XP needed:', '').trim();
  const sub = () => el().querySelector('.goal-card__sub')?.textContent?.replace(/\s+/g, ' ').trim();
  const values = () => ({
    level: input('current-level').value,
    xp: input('current-xp').value,
    targetLevel: input('targetLevel').value,
    targetXp: input('targetXp').value,
  });

  describe('query strings', () => {
    it('opens at level 1 with the next level as the goal when there is no link data', async () => {
      await open('/skills/mining');
      expect(values()).toEqual({ level: '1', xp: '0', targetLevel: '2', targetXp: '83' });
      expect(needed()).toBe('83');
      expect(sub()).toBe('0.0% of the way to 83 XP');
    });

    it('keeps a link that carries a consistent level and XP as it is', async () => {
      await open('/skills/mining?level=40&xp=37224');
      expect(values()).toEqual({
        level: '40',
        xp: '37224',
        targetLevel: '41',
        targetXp: String(getXpForLevel(41)),
      });
      expect(needed()).toBe(fmt(getXpForLevel(41) - 37224));
    });

    it('derives the XP from a level-only link', async () => {
      await open('/skills/mining?level=50');
      expect(values().xp).toBe('101333');
      expect(needed()).toBe(fmt(getXpForLevel(51) - 101333));
      expect(needed()).toBe('10,612');
      expect(sub()).not.toContain('0.0%');
    });

    it('derives the level from an XP-only link', async () => {
      await open('/skills/mining?xp=101333');
      expect(values().level).toBe('50');
      expect(values().targetLevel).toBe('51');
    });

    it('lets the XP win when level and XP disagree', async () => {
      await open('/skills/mining?level=50&xp=10');
      expect(values()).toMatchObject({ level: '1', xp: '10', targetLevel: '2' });
      expect(needed()).toBe(fmt(83 - 10));
      await open('/skills/mining?level=99&xp=50000000');
      expect(values()).toMatchObject({ level: '112', xp: '50000000', targetLevel: '113' });
    });

    it('clamps a negative XP to 0 and never shows a negative percentage', async () => {
      await open('/skills/mining?xp=-100');
      expect(values()).toMatchObject({ level: '1', xp: '0' });
      expect(needed()).toBe('83');
      expect(sub()).not.toContain('-');
    });

    it('clamps a huge level and a huge XP', async () => {
      await open('/skills/mining?level=9999');
      expect(values()).toMatchObject({ level: '127', xp: '200000000' });
      await open('/skills/mining?xp=99999999999');
      expect(values()).toMatchObject({ level: '127', xp: '200000000' });
    });

    it('reads exponent notation and drops decimals', async () => {
      await open('/skills/mining?xp=1e3');
      expect(values().xp).toBe('1000');
      await open('/skills/mining?level=50.9');
      expect(values().level).toBe('50');
    });

    it('treats non-numeric link values as absent', async () => {
      await open('/skills/mining?level=abc&xp=');
      expect(values()).toMatchObject({ level: '1', xp: '0', targetLevel: '2' });
    });

    it('starts from the looked-up player when the link has no usable numbers', async () => {
      TestBed.resetTestingModule();
      TestBed.configureTestingModule({ providers: [provideRouter(routes)] });
      TestBed.inject(PlayerStateService).setPlayer('Test', [
        { skillName: 'Mining', rank: 1234, level: 99, experience: 15_000_000 },
      ]);
      harness = await RouterTestingHarness.create();
      await harness.navigateByUrl('/skills/mining');
      harness.detectChanges();
      expect(values()).toMatchObject({ level: '100', xp: '15000000', targetLevel: '101' });
      expect(el().querySelector('.goal-card__rank')?.textContent).toContain('1,234');
    });

    it('reads the rank and ignores a bad one', async () => {
      await open('/skills/mining?level=40&xp=37224&rank=4321');
      expect(el().querySelector('.goal-card__rank')?.textContent).toContain('4,321');
      await open('/skills/mining?level=40&xp=37224&rank=-3');
      expect(el().querySelector('.goal-card__rank')).toBeNull();
      await open('/skills/mining?level=40&xp=37224&rank=abc');
      expect(el().querySelector('.goal-card__rank')).toBeNull();
    });
  });

  describe('typed values', () => {
    beforeEach(() => open('/skills/mining?level=40&xp=37224'));

    it('clamps an out-of-range current level and writes the clamped value into the box', () => {
      set('current-level', '-5');
      expect(values()).toMatchObject({ level: '1', xp: '0', targetLevel: '41' });
      expect(needed()).toBe(fmt(getXpForLevel(41)));
      set('current-level', '0');
      expect(values()).toMatchObject({ level: '1', xp: '0' });
      set('current-level', '99999999999');
      expect(values()).toMatchObject({ level: '127', xp: '200000000' });
      expect(el().textContent).toContain('Maximum XP reached');
    });

    it('clamps an out-of-range target level and updates XP needed', () => {
      set('targetLevel', '150');
      expect(values()).toMatchObject({ targetLevel: '127', targetXp: '200000000' });
      expect(needed()).toBe(fmt(200_000_000 - 37224));
      set('targetLevel', '-1');
      expect(values()).toMatchObject({ targetLevel: '1', targetXp: '0' });
    });

    it('clamps XP below 0 and above the cap in both XP boxes', () => {
      set('current-xp', '-100');
      expect(values()).toMatchObject({ level: '1', xp: '0' });
      set('targetXp', '999999999999');
      expect(values()).toMatchObject({ targetLevel: '127', targetXp: '200000000' });
      set('targetXp', '-1');
      expect(values().targetXp).toBe('0');
    });

    it('reads 1e3 as 1000, not 1', () => {
      set('current-level', '1e3');
      expect(values().level).toBe('127');
      set('current-xp', '1e3');
      expect(values()).toMatchObject({ xp: '1000', level: '9' });
      set('targetXp', '2e4');
      expect(values().targetXp).toBe('20000');
    });

    it('turns a decimal into the whole number it was read as', () => {
      set('current-level', '60.7');
      expect(values().level).toBe('60');
      set('targetXp', '5000.9');
      expect(values().targetXp).toBe('5000');
    });

    it('puts the previous value back for empty or non-numeric text in each box', () => {
      const before = needed();
      for (const id of ['current-level', 'current-xp', 'targetLevel', 'targetXp']) {
        const held = input(id).value;
        for (const text of ['', 'abc']) {
          set(id, text);
          expect(input(id).value, `${id} ${JSON.stringify(text)}`).toBe(held);
        }
      }
      expect(needed()).toBe(before);
    });

    it('moves the goal above a new starting point and leaves a goal that is still above it', () => {
      set('current-level', '60');
      expect(values()).toMatchObject({ level: '60', targetLevel: '61' });
      set('targetLevel', '70');
      set('current-level', '65');
      expect(values().targetLevel).toBe('70');
      set('current-xp', String(getXpForLevel(80)));
      expect(values()).toMatchObject({ level: '80', targetLevel: '81' });
    });

    it('shows no negative figure when the target is below the starting point', () => {
      set('targetLevel', '10');
      expect(values().targetLevel).toBe('10');
      expect(needed()).toBeUndefined();
      expect(el().querySelector('.goal-card__result')?.textContent).toContain(
        'Set a target XP above your current XP.',
      );
      set('targetXp', '100');
      expect(el().querySelector('.goal-card__result')?.textContent).not.toContain('-');
    });
  });

  describe('a target inside the current level', () => {
    beforeEach(() => open('/skills/mining?level=50&xp=101333'));

    it('shows XP needed and progress instead of asking for a higher level', () => {
      set('targetXp', '102333');
      expect(values()).toMatchObject({ level: '50', targetLevel: '50', targetXp: '102333' });
      expect(needed()).toBe('1,000');
      expect(el().textContent).not.toContain('Set a target XP above your current XP');
      expect(sub()).toBe(`${((101333 / 102333) * 100).toFixed(1)}% of the way to 102,333 XP`);
      expect(el().querySelector('[role="progressbar"]')?.getAttribute('aria-label')).toBe(
        'Progress to 102,333 XP',
      );
    });

    it('agrees with the table: no "set a target" prompt while the table shows action counts', () => {
      set('targetXp', '102333');
      const table = el().querySelector('app-skill-actions-table')!;
      expect(table.textContent).not.toContain('Set a target');
      expect(el().querySelector('.goal-card__result')?.textContent).not.toContain('Set a target');
    });

    it('asks for a higher target when the target XP equals the starting XP', () => {
      set('targetXp', '101333');
      expect(needed()).toBeUndefined();
      expect(el().querySelector('.goal-card__result')?.textContent).toContain(
        'Set a target XP above your current XP.',
      );
    });
  });
});

describe('SkillCalculator badge on a repeated query emission', () => {
  const flush = () => new Promise((resolve) => setTimeout(resolve));
  afterEach(() => vi.restoreAllMocks());

  it('keeps a badge that is already showing when a second fetch for the same skill would fail', async () => {
    const calls: string[] = [];
    vi.spyOn(ImageService.prototype, 'getSkillIcon').mockImplementation((name) => {
      calls.push(name);
      return calls.length === 1
        ? Promise.resolve('data:image/png;base64,AAAA')
        : Promise.reject(new Error('down'));
    });
    const query = new BehaviorSubject(convertToParamMap({}));
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(withXhr()),
        provideHttpClientTesting(),
        { provide: PLATFORM_ID, useValue: 'browser' },
        {
          provide: ActivatedRoute,
          useValue: {
            paramMap: new BehaviorSubject(convertToParamMap({ skill: 'mining' })),
            queryParamMap: query,
          },
        },
      ],
    });
    const fixture = TestBed.createComponent(SkillCalculator);
    fixture.detectChanges();
    await flush();
    fixture.detectChanges();
    const badge = () => (fixture.nativeElement as HTMLElement).querySelector('.skill-badge');
    expect(badge()?.querySelector('img')?.getAttribute('src')).toBe('data:image/png;base64,AAAA');

    query.next(convertToParamMap({ level: '50' }));
    await flush();
    fixture.detectChanges();
    expect(calls).toEqual(['Mining']);
    expect(badge()?.querySelector('img')?.getAttribute('src')).toBe('data:image/png;base64,AAAA');
    expect(fixture.componentInstance.skillIconFailed()).toBe(false);
  });

  it('does not let a late failure remove a badge that arrived from an earlier request', async () => {
    let rejectSecond: (e: Error) => void = () => undefined;
    let resolveFirst: (uri: string) => void = () => undefined;
    let n = 0;
    vi.spyOn(ImageService.prototype, 'getSkillIcon').mockImplementation(() => {
      n++;
      return new Promise<string>((resolve, reject) => {
        if (n === 1) resolveFirst = resolve;
        else rejectSecond = reject;
      });
    });
    const query = new BehaviorSubject(convertToParamMap({}));
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(withXhr()),
        provideHttpClientTesting(),
        { provide: PLATFORM_ID, useValue: 'browser' },
        {
          provide: ActivatedRoute,
          useValue: {
            paramMap: new BehaviorSubject(convertToParamMap({ skill: 'mining' })),
            queryParamMap: query,
          },
        },
      ],
    });
    const fixture = TestBed.createComponent(SkillCalculator);
    fixture.detectChanges();
    // Still pending when the query changes, so a second request starts; the first one then lands.
    query.next(convertToParamMap({ level: '50' }));
    resolveFirst('data:image/png;base64,AAAA');
    await flush();
    rejectSecond(new Error('down'));
    await flush();
    fixture.detectChanges();
    const badge = (fixture.nativeElement as HTMLElement).querySelector('.skill-badge');
    expect(badge?.querySelector('img')?.getAttribute('src')).toBe('data:image/png;base64,AAAA');
  });
});
