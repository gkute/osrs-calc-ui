import { Component, Input, OnInit, inject, signal, ChangeDetectionStrategy } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Icon } from '../../../shared/components/icon/icon';
import { QuestPanel } from '../../../shared/components/quest-panel/quest-panel';
import { SkillActionsTable } from '../../../shared/components/skill-actions-table/skill-actions-table';
import { SkillDataService } from '../../../core/services/skill-data.service';
import { PlayerStateService } from '../../../core/services/player-state.service';

@Component({
  selector: 'app-smithing',
  imports: [SkillActionsTable, QuestPanel, FormsModule, Icon],
  templateUrl: './smithing.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './smithing.scss',
})
export class Smithing implements OnInit {
  @Input() currentLevel = 1;
  @Input() currentXp = 0;
  @Input() targetLevel = 2;
  @Input() targetXp = 0;

  private readonly skillDataService = inject(SkillDataService);
  readonly playerState = inject(PlayerStateService);
  goldsmiithGauntlets = signal(false);
  quests = signal<string[]>([]);

  ngOnInit(): void {
    this.skillDataService.getSkillQuests('smithing').subscribe({
      next: (q) => this.quests.set(q),
      error: () => {},
    });
  }
}
