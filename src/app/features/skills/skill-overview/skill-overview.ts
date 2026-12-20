import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { skillEditorial } from '../../../core/content/skill-content';
import { buildSkillOverview } from '../../../core/content/skill-overview';
import { SkillSnapshotStore } from '../../../core/services/skill-snapshot.store';

/** Explanatory text for a skill page, generated from the skill's snapshot (see `buildSkillOverview`). */
@Component({
  selector: 'app-skill-overview',
  imports: [RouterLink],
  templateUrl: './skill-overview.html',
  styleUrl: './skill-overview.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SkillOverview {
  private readonly store = inject(SkillSnapshotStore);

  /** Lower-case skill slug, e.g. `mining`. */
  readonly slug = input.required<string>();

  readonly overview = computed(() => {
    const slug = this.slug().toLowerCase();
    const snapshot = this.store.get(slug);
    return snapshot && snapshot.actions.length > 0 ? buildSkillOverview(slug, snapshot) : null;
  });

  readonly editorial = computed(() => skillEditorial[this.slug().toLowerCase()] ?? []);
}
