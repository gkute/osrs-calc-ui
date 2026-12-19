import { DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, ParamMap, RouterLink } from '@angular/router';
import { isCalculatorSlug, skills } from '../../core/data/skills';
import { PlayerStateService } from '../../core/services/player-state.service';
import { MAX_VIRTUAL_LEVEL, MAX_XP, getXpForLevel, isVirtualLevel } from '../../core/xp/xp-table';
import {
  XpPoint,
  goalAbove,
  parseWhole,
  pointForLevel,
  pointForXp,
  startingPoint,
} from '../../core/xp/xp-input';
import { Breadcrumbs, Crumb } from '../../shared/components/breadcrumbs/breadcrumbs';

@Component({
  selector: 'app-xp-calculator',
  imports: [DecimalPipe, RouterLink, Breadcrumbs],
  templateUrl: './xp-calculator.html',
  styleUrl: './xp-calculator.scss',
  host: { class: 'container page' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class XpCalculator {
  private readonly route = inject(ActivatedRoute);
  private readonly playerState = inject(PlayerStateService);

  readonly crumbs: Crumb[] = [
    { label: 'Home', path: '/' },
    { label: 'XP calculator', path: '/xp-calculator' },
  ];

  /** Every hiscore skill except Overall. */
  readonly skillOptions = skills.filter((s) => s.slug !== 'overall');
  readonly maxLevel = MAX_VIRTUAL_LEVEL;
  readonly maxXp = MAX_XP;

  readonly skill = signal('');
  readonly currentLevel = signal(1);
  readonly currentXp = signal(0);
  readonly targetLevel = signal(2);
  readonly targetXp = signal(getXpForLevel(2));

  readonly xpNeeded = computed(() => Math.max(0, this.targetXp() - this.currentXp()));
  readonly progressPercent = computed(() => {
    const target = this.targetXp();
    return target <= 0 ? 100 : Math.min(100, (this.currentXp() / target) * 100);
  });
  readonly skillName = computed(
    () => this.skillOptions.find((s) => s.slug === this.skill())?.name ?? '',
  );
  readonly hasCalculator = computed(() => isCalculatorSlug(this.skill()));
  readonly isVirtualTarget = computed(() => isVirtualLevel(this.targetLevel()));
  readonly calculatorQuery = computed(() => ({
    level: this.currentLevel(),
    xp: this.currentXp(),
  }));

  constructor() {
    this.route.queryParamMap
      .pipe(takeUntilDestroyed())
      .subscribe((params) => this.applyQuery(params));
  }

  onSkillChange(event: Event): void {
    this.skill.set((event.target as HTMLSelectElement).value);
  }

  /*
   * Typed numbers are clamped to the valid range, stored, and written back into the box, so the box
   * and the answer always agree. Text that is not a number puts the previous value back instead.
   * The write-back is needed because `[value]` does not re-render when the clamped value equals the
   * signal that is already set (typing 150 in a box that already holds 127, say).
   */
  onCurrentLevelChange(event: Event): void {
    const field = event.target as HTMLInputElement;
    const value = parseWhole(field.value);
    if (value === undefined) return this.restore(field, this.currentLevel());
    const point = pointForLevel(value);
    this.setCurrent(point);
    field.value = String(point.level);
  }

  onCurrentXpChange(event: Event): void {
    const field = event.target as HTMLInputElement;
    const value = parseWhole(field.value);
    if (value === undefined) return this.restore(field, this.currentXp());
    const point = pointForXp(value);
    this.setCurrent(point);
    field.value = String(point.xp);
  }

  onTargetLevelChange(event: Event): void {
    const field = event.target as HTMLInputElement;
    const value = parseWhole(field.value);
    if (value === undefined) return this.restore(field, this.targetLevel());
    const point = pointForLevel(value);
    this.setTarget(point);
    field.value = String(point.level);
  }

  onTargetXpChange(event: Event): void {
    const field = event.target as HTMLInputElement;
    const value = parseWhole(field.value);
    if (value === undefined) return this.restore(field, this.targetXp());
    const point = pointForXp(value);
    this.setTarget(point);
    field.value = String(point.xp);
  }

  private restore(field: HTMLInputElement, current: number): void {
    field.value = String(current);
  }

  private applyQuery(params: ParamMap): void {
    const slug = (params.get('skill') ?? '').toLowerCase();
    this.skill.set(this.skillOptions.some((s) => s.slug === slug) ? slug : '');

    let level = parseWhole(params.get('level'));
    let xp = parseWhole(params.get('xp'));
    if (level === undefined && xp === undefined && this.skill()) {
      // No numbers in the link: start from the looked-up player's figures for this skill, if any.
      const entry = this.playerState
        .skills()
        .find((s) => s.skillName.toLowerCase() === this.skill());
      level = entry?.level;
      xp = entry?.experience;
    }
    const start = startingPoint(level, xp);
    if (start) this.setCurrent(start);
  }

  /** Sets the starting point and keeps the goal above it. */
  private setCurrent(point: XpPoint): void {
    this.currentLevel.set(point.level);
    this.currentXp.set(point.xp);
    this.setTarget(goalAbove(point, { level: this.targetLevel(), xp: this.targetXp() }));
  }

  private setTarget(point: XpPoint): void {
    this.targetLevel.set(point.level);
    this.targetXp.set(point.xp);
  }
}
