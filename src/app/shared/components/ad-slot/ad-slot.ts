import {
  Component,
  ViewEncapsulation,
  afterNextRender,
  computed,
  input,
  ChangeDetectionStrategy,
} from '@angular/core';
import { siteConfig } from '../../../core/seo/site.config';

declare global {
  interface Window {
    adsbygoogle?: unknown[];
  }
}

/** True for a real AdSense slot ID: digits only. The placeholder `XXXXXXXXXX` is not. */
export function isValidAdSlotId(slot: string | null | undefined): boolean {
  return /^\d+$/.test(slot ?? '');
}

/**
 * One AdSense display unit. With a placeholder slot ID it renders nothing and takes no space, so a site
 * without approved slots shows no empty bands (and no `<ins class="adsbygoogle">` is ever prerendered).
 * Slot IDs live in `src/environments`. Hydration is skipped: the unit is filled in by Google's script in
 * the browser and its DOM must not be compared with the prerendered one.
 *
 * The unit is the fixed-size responsive technique from Google's documentation: 320x100 on phones, 468x60
 * from 500px wide and 728x90 from 800px (see `ad-slot.scss`). The wrapper reserves exactly the height of
 * the unit that is showing, so the page does not shift when the ad loads.
 */
@Component({
  selector: 'app-ad-slot',
  templateUrl: './ad-slot.html',
  styleUrl: './ad-slot.scss',
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.Eager,
  host: { ngSkipHydration: 'true' },
})
export class AdSlot {
  /** AdSense ad-slot ID for this unit. */
  readonly slot = input('');

  readonly publisherId = siteConfig.publisherId;
  readonly isValid = computed(() => isValidAdSlotId(this.slot()));

  constructor() {
    afterNextRender(() => {
      if (!this.isValid()) return;
      (window.adsbygoogle = window.adsbygoogle ?? []).push({});
    });
  }
}
