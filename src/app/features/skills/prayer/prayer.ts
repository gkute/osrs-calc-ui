import {
  Component,
  Input,
  OnInit,
  computed,
  inject,
  signal,
  ChangeDetectionStrategy,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Icon } from '../../../shared/components/icon/icon';
import { SkillActionsTable } from '../../../shared/components/skill-actions-table/skill-actions-table';
import { SkillDataService } from '../../../core/services/skill-data.service';
import { PrayerBonus } from '../../../core/models/osrs.models';

@Component({
  selector: 'app-prayer',
  imports: [SkillActionsTable, FormsModule, Icon],
  templateUrl: './prayer.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './prayer.scss',
})
export class Prayer implements OnInit {
  @Input() currentLevel = 1;
  @Input() currentXp = 0;
  @Input() targetLevel = 2;
  @Input() targetXp = 0;

  private readonly skillDataService = inject(SkillDataService);

  prayerBonuses = signal<PrayerBonus[]>([]);
  /** The option the visitor picked; options can share a multiplier, so the option itself is kept. */
  private readonly pickedBonus = signal<PrayerBonus | null>(null);
  /** The picked option, or, before any pick, the option that applies no bonus. */
  readonly selectedBonus = computed(
    () => this.pickedBonus() ?? this.prayerBonuses().find((b) => b.multiplier === 1) ?? null,
  );
  readonly selectedBonusMultiplier = computed(() => this.selectedBonus()?.multiplier ?? 1);

  selectBonus(bonus: PrayerBonus): void {
    this.pickedBonus.set(bonus);
  }

  ngOnInit(): void {
    this.skillDataService.getPrayerBonuses().subscribe({
      next: (bonuses) => this.prayerBonuses.set(bonuses),
      error: () => {},
    });
  }
}
