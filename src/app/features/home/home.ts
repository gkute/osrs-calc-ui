import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  afterNextRender,
  computed,
  inject,
  signal,
} from '@angular/core';
import { DatePipe, DecimalPipe, NgTemplateOutlet } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { environment } from '../../../environments/environment';
import { PlayerService } from '../../core/services/player.service';
import { PlayerStateService } from '../../core/services/player-state.service';
import { ImageService } from '../../core/services/image.service';
import {
  LookupErrorKind,
  classifyLookupError,
  lookupErrorMessage,
} from '../../core/services/lookup-error';
import { HiscoreEntry } from '../../core/models/osrs.models';
import { calculatorSlugs, isCalculatorSlug, skills } from '../../core/data/skills';
import { methodsLine } from '../../core/content/skill-summaries';
import { dataUpdatedDate } from '../../core/data/site-nav';
import { AdSlot } from '../../shared/components/ad-slot/ad-slot';
import { Icon } from '../../shared/components/icon/icon';

interface LookupError {
  kind: LookupErrorKind;
  message: string;
}

@Component({
  selector: 'app-home',
  imports: [FormsModule, DatePipe, DecimalPipe, NgTemplateOutlet, RouterLink, AdSlot, Icon],
  templateUrl: './home.html',
  host: { class: 'container container--calculator page' },
  styleUrl: './home.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Home implements OnInit {
  private readonly playerService = inject(PlayerService);
  private readonly imageService = inject(ImageService);
  readonly playerState = inject(PlayerStateService);

  readonly calculatorCount = calculatorSlugs.length;
  readonly dataUpdated = dataUpdatedDate;
  readonly adSlotId = environment.ads.homeSlotId;
  readonly calculators = calculatorSlugs.map((slug) => ({
    slug,
    name: skills.find((s) => s.slug === slug)?.name ?? slug,
    methods: methodsLine(slug),
  }));

  /**
   * True once the page is live in the browser. The saved player is read from localStorage there, so the
   * parts that depend on it wait for this; the prerendered page and the first client render then match.
   */
  readonly ready = signal(false);

  /** Whether the stats panel is open: all 24 cards push the calculators far down on a phone, so it starts closed there. */
  readonly statsOpen = signal(true);

  constructor() {
    afterNextRender(() => {
      this.statsOpen.set(window.matchMedia?.('(min-width: 640px)')?.matches ?? true);
      this.ready.set(true);
    });
  }

  searchName = '';
  readonly loading = signal(false);
  readonly error = signal<LookupError | null>(null);
  /** Said to screen readers when a lookup starts and when it succeeds. */
  readonly statusMessage = signal('');
  readonly skillIcons = signal<ReadonlyMap<string, string>>(new Map());

  /** The player's skills, the Overall total apart. */
  readonly skillEntries = computed(() =>
    this.playerState.skills().filter((s) => s.skillName !== 'Overall'),
  );
  readonly overall = computed(() =>
    this.playerState.skills().find((s) => s.skillName === 'Overall'),
  );

  ngOnInit(): void {
    const existing = this.playerState.skills();
    if (existing.length > 0) this.searchName = this.playerState.playerName();
    // Icons come from the API at run time (nothing is bundled), so this only runs in the browser.
    this.loadSkillIcons([
      ...this.calculators.map((c) => c.name),
      ...existing.map((e) => e.skillName),
    ]);
  }

  lookup(): void {
    const name = this.searchName.trim();
    if (!name || this.loading()) return;

    this.loading.set(true);
    this.error.set(null);
    this.statusMessage.set(`Looking up ${name}…`);

    this.playerService.getPlayer(name).subscribe({
      next: (entries: HiscoreEntry[]) => {
        // A reply with no skills is no data for the name: say so, as for a 404, and keep any loaded player.
        if (entries.length === 0) {
          this.error.set({ kind: 'not-found', message: lookupErrorMessage('not-found', name) });
          this.statusMessage.set('');
          this.loading.set(false);
          return;
        }
        this.playerState.setPlayer(name, entries);
        this.loading.set(false);
        this.statusMessage.set(`Loaded ${entries.length} skills for ${name}.`);
        this.loadSkillIcons(entries.map((e) => e.skillName));
      },
      error: (err: unknown) => {
        const kind = classifyLookupError(err);
        this.error.set({ kind, message: lookupErrorMessage(kind, name) });
        this.statusMessage.set('');
        this.loading.set(false);
      },
    });
  }

  /** The level of the loaded player in a calculator skill, or 0 when no player is loaded. */
  levelOf(skillName: string): number {
    return this.playerState.getSkillLevel(skillName);
  }

  /** Skills with a calculator open it; the other combat-style skills open the XP calculator. Overall is not a link. */
  hasCalculator(skill: HiscoreEntry): boolean {
    return isCalculatorSlug(skill.skillName.toLowerCase());
  }

  opensXpCalculator(skill: HiscoreEntry): boolean {
    return skill.skillName !== 'Overall' && !this.hasCalculator(skill);
  }

  private readonly requestedIcons = new Set<string>();

  private loadSkillIcons(skillNames: readonly string[]): void {
    for (const name of new Set(skillNames)) {
      if (this.requestedIcons.has(name)) continue;
      this.requestedIcons.add(name);
      this.imageService
        .getSkillIcon(name)
        .then((dataUri) => {
          if (!dataUri) return;
          this.skillIcons.update((current) => new Map(current).set(name, dataUri));
        })
        .catch(() => {});
    }
  }
}
