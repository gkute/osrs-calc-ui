import { Component, Input, OnInit, inject, signal, ChangeDetectionStrategy } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { QuestPanel } from '../../../shared/components/quest-panel/quest-panel';
import { SkillActionsTable } from '../../../shared/components/skill-actions-table/skill-actions-table';
import { OutfitBonusPanel } from '../../../shared/components/outfit-bonus-panel/outfit-bonus-panel';
import { SkillDataService } from '../../../core/services/skill-data.service';
import { PlayerStateService } from '../../../core/services/player-state.service';

@Component({
  selector: 'app-mining',
  imports: [SkillActionsTable, QuestPanel, OutfitBonusPanel, FormsModule],
  templateUrl: './mining.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './mining.scss',
})
export class Mining implements OnInit {
  @Input() currentLevel = 1;
  @Input() currentXp = 0;
  @Input() targetLevel = 2;
  @Input() targetXp = 0;

  private readonly skillDataService = inject(SkillDataService);
  readonly playerState = inject(PlayerStateService);
  outfitMultiplier = signal(1.0);
  quests = signal<string[]>([]);

  ngOnInit(): void {
    this.skillDataService.getSkillQuests('mining').subscribe({
      next: (q) => this.quests.set(q),
      error: () => {},
    });
  }
}
