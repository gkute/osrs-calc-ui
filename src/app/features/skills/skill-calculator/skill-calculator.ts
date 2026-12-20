import {
  Component,
  inject,
  OnInit,
  PLATFORM_ID,
  signal,
  computed,
  ChangeDetectionStrategy,
} from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { TitleCasePipe, DecimalPipe, isPlatformBrowser } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Breadcrumbs, Crumb } from '../../../shared/components/breadcrumbs/breadcrumbs';
import { Icon } from '../../../shared/components/icon/icon';
import { AdSlot } from '../../../shared/components/ad-slot/ad-slot';
import { environment } from '../../../../environments/environment';
import { calculatorLinks } from '../../../core/data/site-nav';
import { methodsLine } from '../../../core/content/skill-summaries';
import { SkillOverview } from '../skill-overview/skill-overview';
import { combineLatest } from 'rxjs';
import { ImageService } from '../../../core/services/image.service';
import { PlayerStateService } from '../../../core/services/player-state.service';
import {
  MAX_VIRTUAL_LEVEL,
  MAX_XP,
  getXpForLevel,
  isVirtualLevel,
} from '../../../core/xp/xp-table';
import {
  XpPoint,
  goalAbove,
  nextLevelGoal,
  parseWhole,
  pointForLevel,
  pointForXp,
  startingPoint,
} from '../../../core/xp/xp-input';
import { Agility } from '../agility/agility';
import { Construction } from '../construction/construction';
import { Cooking } from '../cooking/cooking';
import { Crafting } from '../crafting/crafting';
import { Farming } from '../farming/farming';
import { Firemaking } from '../firemaking/firemaking';
import { Fishing } from '../fishing/fishing';
import { Fletching } from '../fletching/fletching';
import { Herblore } from '../herblore/herblore';
import { Hunter } from '../hunter/hunter';
import { Magic } from '../magic/magic';
import { Mining } from '../mining/mining';
import { Prayer } from '../prayer/prayer';
import { Runecrafting } from '../runecrafting/runecrafting';
import { Sailing } from '../sailing/sailing';
import { Smithing } from '../smithing/smithing';
import { Thieving } from '../thieving/thieving';
import { Woodcutting } from '../woodcutting/woodcutting';

@Component({
  selector: 'app-skill-calculator',
  imports: [
    TitleCasePipe,
    DecimalPipe,
    FormsModule,
    RouterLink,
    Breadcrumbs,
    Icon,
    AdSlot,
    SkillOverview,
    Agility,
    Construction,
    Cooking,
    Crafting,
    Farming,
    Firemaking,
    Fishing,
    Fletching,
    Herblore,
    Hunter,
    Magic,
    Mining,
    Prayer,
    Runecrafting,
    Sailing,
    Smithing,
    Thieving,
    Woodcutting,
  ],
  host: { class: 'container container--calculator page' },
  templateUrl: './skill-calculator.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './skill-calculator.scss',
})
export class SkillCalculator implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly imageService = inject(ImageService);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  readonly playerState = inject(PlayerStateService);

  readonly skill = signal<string>('');
  readonly railLinks = calculatorLinks;
  readonly adSlotId = environment.ads.skillSlotId;
  /** e.g. "41 methods, levels 1 to 92"; empty for a skill without a summary. */
  readonly methodsText = computed(() => methodsLine(this.skill()));
  readonly crumbs = computed<Crumb[]>(() => [
    { label: 'Home', path: '/' },
    { label: 'Calculators', path: '/skills' },
    { label: this.titleCase(this.skill()), path: `/skills/${this.skill()}` },
  ]);
  readonly currentRank = signal<number>(0);
  currentLevel = signal<number>(1);
  currentXp = signal<number>(0);
  targetLevel = signal<number>(2);
  targetXp = signal<number>(getXpForLevel(2));
  skillIconUri = signal<string | null>(null);
  /** True once the icon request failed or came back empty in the browser; the badge and its width are then dropped. The server render stays pending so hydration matches. */
  readonly skillIconFailed = signal(false);

  readonly xpNeeded = computed(() => {
    const needed = this.targetXp() - this.currentXp();
    return needed > 0 ? needed : 0;
  });

  readonly progressPercent = computed(() => {
    const target = this.targetXp();
    if (target <= 0) return 100;
    return Math.min(100, (this.currentXp() / target) * 100);
  });

  readonly maxXp = MAX_XP;
  readonly maxLevel = MAX_VIRTUAL_LEVEL;
  readonly isVirtualLevel = isVirtualLevel;

  ngOnInit(): void {
    combineLatest([this.route.paramMap, this.route.queryParamMap]).subscribe(
      ([params, queryParams]) => {
        const skillName = params.get('skill') ?? '';
        const skillChanged = skillName !== this.skill();
        if (skillChanged) {
          this.skillIconUri.set(null);
          this.skillIconFailed.set(false);
        }
        this.skill.set(skillName);
        // A badge that is already showing for this skill is never fetched again.
        if (skillChanged || !this.skillIconUri()) this.loadIcon(skillName);

        let level = parseWhole(queryParams.get('level'));
        let xp = parseWhole(queryParams.get('xp'));
        let rank = Math.max(0, parseWhole(queryParams.get('rank')) ?? 0);

        // Fall back to PlayerStateService when the link carries no usable level or XP
        if (level === undefined && xp === undefined && skillName) {
          const entry = this.playerState
            .skills()
            .find((s) => s.skillName.toLowerCase() === skillName.toLowerCase());
          level = entry?.level;
          xp = entry?.experience;
          rank = entry?.rank ?? 0;
        }

        // XP wins over a level that disagrees with it; see `startingPoint`.
        const start = startingPoint(level, xp) ?? pointForLevel(1);
        this.currentRank.set(rank);
        this.setCurrent(start, nextLevelGoal(start));
      },
    );
  }

  private titleCase(value: string): string {
    return value.charAt(0).toUpperCase() + value.slice(1);
  }

  private loadIcon(skillName: string): void {
    if (!skillName) return;
    const name = skillName.charAt(0).toUpperCase() + skillName.slice(1);
    const isCurrent = () => skillName === this.skill();
    const fail = () => {
      if (this.isBrowser && isCurrent() && !this.skillIconUri()) this.skillIconFailed.set(true);
    };
    this.imageService
      .getSkillIcon(name)
      .then((dataUri) => {
        if (!isCurrent()) return;
        if (dataUri) this.skillIconUri.set(dataUri);
        else fail();
      })
      .catch(fail);
  }

  /*
   * Typed numbers are clamped to the valid range, stored, and written back into the box, so the box
   * and the answer always agree (`[value]` does not re-render when the clamped value equals the
   * signal that is already set). Text that is not a number puts the previous value back instead.
   */
  onCurrentLevelChange(event: Event): void {
    const field = event.target as HTMLInputElement;
    const value = parseWhole(field.value);
    if (value === undefined) return this.restore(field, this.currentLevel());
    const point = pointForLevel(value);
    this.setCurrent(point, goalAbove(point, { level: this.targetLevel(), xp: this.targetXp() }));
    field.value = String(point.level);
  }

  onCurrentXpChange(event: Event): void {
    const field = event.target as HTMLInputElement;
    const value = parseWhole(field.value);
    if (value === undefined) return this.restore(field, this.currentXp());
    const point = pointForXp(value);
    this.setCurrent(point, goalAbove(point, { level: this.targetLevel(), xp: this.targetXp() }));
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

  private setCurrent(current: XpPoint, target: XpPoint): void {
    this.currentLevel.set(current.level);
    this.currentXp.set(current.xp);
    this.setTarget(target);
  }

  private setTarget(point: XpPoint): void {
    this.targetLevel.set(point.level);
    this.targetXp.set(point.xp);
  }

  getXpForLevel = getXpForLevel;
}
