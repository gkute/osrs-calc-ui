import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { PlayerStateService } from '../../../core/services/player-state.service';
import { Icon } from '../icon/icon';

/** The "Completed quests" panel shared by the calculators whose data has quests. Ticks are saved by `PlayerStateService`. */
@Component({
  selector: 'app-quest-panel',
  imports: [Icon],
  templateUrl: './quest-panel.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class QuestPanel {
  private readonly playerState = inject(PlayerStateService);

  /** The quests listed for the skill. The panel renders nothing when there are none. */
  readonly quests = input.required<readonly string[]>();
  /** What ticking a quest does on this page. */
  readonly hint = input(
    "Tick the quests you've completed to unlock quest-locked training methods.",
  );

  /**
   * Whether the panel starts open. It does by default: a row's "Needs {quest}" tag in the table points
   * here, so the ticks should be in view. The visitor's own open/close is not overridden afterwards.
   */
  readonly startOpen = input(true);

  readonly completedCount = computed(() => {
    const done = this.playerState.completedQuests();
    return this.quests().filter((quest) => done.has(quest)).length;
  });

  isComplete(quest: string): boolean {
    return this.playerState.completedQuests().has(quest);
  }

  toggle(quest: string): void {
    this.playerState.toggleQuest(quest);
  }
}
