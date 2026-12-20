import { Component, Input, OnInit, inject, signal, ChangeDetectionStrategy } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { QuestPanel } from '../../../shared/components/quest-panel/quest-panel';
import { SkillActionsTable } from '../../../shared/components/skill-actions-table/skill-actions-table';
import { SkillDataService } from '../../../core/services/skill-data.service';
import { PlayerStateService } from '../../../core/services/player-state.service';

@Component({
  selector: 'app-construction',
  imports: [SkillActionsTable, QuestPanel, FormsModule],
  templateUrl: './construction.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './construction.scss',
})
export class Construction implements OnInit {
  @Input() currentLevel = 1;
  @Input() currentXp = 0;
  @Input() targetLevel = 2;
  @Input() targetXp = 0;

  private readonly skillDataService = inject(SkillDataService);
  readonly playerState = inject(PlayerStateService);
  quests = signal<string[]>([]);

  ngOnInit(): void {
    this.skillDataService.getSkillQuests('construction').subscribe({
      next: (q) => this.quests.set(q),
      error: () => {},
    });
  }
}
