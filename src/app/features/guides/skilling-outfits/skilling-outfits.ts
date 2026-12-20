import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { countOf, formatNumber, joinList } from '../../../core/content/format';
import { outfitSlugs, skills } from '../../../core/data/skills';
import { OutfitDefinition } from '../../../core/models/osrs.models';
import { SkillSnapshotStore } from '../../../core/services/skill-snapshot.store';
import { AdSlot } from '../../../shared/components/ad-slot/ad-slot';
import { Breadcrumbs, Crumb } from '../../../shared/components/breadcrumbs/breadcrumbs';
import { environment } from '../../../../environments/environment';

export interface OutfitEntry {
  slug: string;
  skill: string;
  outfit: OutfitDefinition;
  /** Gauntlet-style entries have a single piece with no percentage; the note says what they do. */
  isGauntlets: boolean;
  /** Pieces plus set bonus, in percent. */
  total: number;
}

export function toEntry(slug: string, outfit: OutfitDefinition): OutfitEntry {
  const pieceTotal = outfit.pieces.reduce((sum, p) => sum + p.bonusPercent, 0);
  return {
    slug,
    skill: skills.find((s) => s.slug === slug)?.name ?? slug,
    outfit,
    isGauntlets: outfit.pieces.length === 1 && outfit.pieces[0].bonusPercent === 0,
    total: Math.round((pieceTotal + outfit.fullSetBonusPercent) * 100) / 100,
  };
}

@Component({
  selector: 'app-skilling-outfits',
  imports: [RouterLink, Breadcrumbs, AdSlot],
  templateUrl: './skilling-outfits.html',
  host: { class: 'container page' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SkillingOutfits {
  /** AdSense slot for the single unit on this page (renders nothing until it is a numeric ID). */
  readonly adSlotId = environment.ads.guideSlotId;

  private readonly store = inject(SkillSnapshotStore);

  readonly crumbs: Crumb[] = [
    { label: 'Home', path: '/' },
    { label: 'Guides', path: '/guides' },
    { label: 'Skilling outfits', path: '/guides/skilling-outfits' },
  ];

  readonly formatNumber = formatNumber;

  readonly entries = computed<OutfitEntry[]>(() =>
    outfitSlugs.flatMap((slug) => {
      const outfit = this.store.get(slug)?.outfit;
      return outfit ? [toEntry(slug, outfit)] : [];
    }),
  );
  readonly outfits = computed(() => this.entries().filter((e) => !e.isGauntlets));
  readonly gauntlets = computed(() => this.entries().filter((e) => e.isGauntlets));
  readonly summary = computed(() => {
    const outfits = this.outfits();
    const gauntlets = this.gauntlets();
    const base = `The data holds ${countOf(outfits.length, 'outfit')} for ${joinList(outfits.map((e) => e.skill))}`;
    return gauntlets.length > 0
      ? `${base} and one piece of equipment, the ${gauntlets[0].outfit.pieces[0].name.toLowerCase()}, for ${gauntlets[0].skill}.`
      : `${base}.`;
  });
}
