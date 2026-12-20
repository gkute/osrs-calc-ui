import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient, withXhr } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { loadSkillSnapshot } from '../../../core/data/skill-snapshot.loader';
import { SkillSnapshotStore } from '../../../core/services/skill-snapshot.store';
import { Prayer } from './prayer';

describe('Prayer', () => {
  let component: Prayer;
  let fixture: ComponentFixture<Prayer>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Prayer],
    }).compileComponents();

    fixture = TestBed.createComponent(Prayer);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});

describe('Prayer altar options', () => {
  let fixture: ComponentFixture<Prayer>;
  let names: string[];
  const radios = () => [
    ...(fixture.nativeElement as HTMLElement).querySelectorAll<HTMLInputElement>(
      '.bonus-option input',
    ),
  ];
  const checkedNames = () =>
    radios()
      .map((radio, i) => (radio.checked ? names[i] : null))
      .filter((n): n is string => n !== null);
  const pick = (name: string) => {
    radios()[names.indexOf(name)].click();
    fixture.detectChanges();
  };

  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(withXhr()), provideHttpClientTesting()],
    });
    const snapshot = (await loadSkillSnapshot('prayer'))!;
    TestBed.inject(SkillSnapshotStore).set(snapshot);
    names = snapshot.prayerBonuses!.map((b) => b.name);
    fixture = TestBed.createComponent(Prayer);
    fixture.detectChanges();
  });

  it('has options that share a multiplier in the data', () => {
    const multipliers = fixture.componentInstance.prayerBonuses().map((b) => b.multiplier);
    expect(new Set(multipliers).size).toBeLessThan(multipliers.length);
    expect(new Set(names).size).toBe(names.length);
  });

  it('starts with the option that applies no bonus checked, and only that one', () => {
    expect(checkedNames()).toEqual(['None (bury / scatter)']);
    expect(fixture.componentInstance.selectedBonusMultiplier()).toBe(1);
  });

  it('checks only the clicked option when another one has the same multiplier', () => {
    pick('Lit gilded altar (2 burners)');
    expect(checkedNames()).toEqual(['Lit gilded altar (2 burners)']);
    pick('Chaos altar (Wilderness)');
    expect(checkedNames()).toEqual(['Chaos altar (Wilderness)']);
    pick('Sinister Offering');
    expect(checkedNames()).toEqual(['Sinister Offering']);
    pick('Sacred bone burner');
    expect(checkedNames()).toEqual(['Sacred bone burner']);
  });

  it('keeps the XP multiplier of the picked option', () => {
    pick('Lit gilded altar (2 burners)');
    expect(fixture.componentInstance.selectedBonusMultiplier()).toBe(3.5);
    pick('Ectofuntus');
    expect(fixture.componentInstance.selectedBonusMultiplier()).toBe(4);
    pick('Sacred bone burner');
    expect(fixture.componentInstance.selectedBonusMultiplier()).toBe(3);
    pick('None (bury / scatter)');
    expect(fixture.componentInstance.selectedBonusMultiplier()).toBe(1);
  });
});
