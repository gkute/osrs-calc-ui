import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { siteConfig } from '../../../core/seo/site.config';
import { Breadcrumbs, Crumb } from '../../../shared/components/breadcrumbs/breadcrumbs';

/** Browser storage this site's code uses. Each entry is checked against the code by the privacy spec. */
export const STORAGE_ITEMS = {
  theme: 'osrs-theme',
  player: 'osrs-player-state',
  icons: 'osrs-icon-cache',
  reload: 'skill-snapshot-reload',
} as const;

export const PRIVACY_UPDATED = '2026-12-19';

@Component({
  selector: 'app-privacy',
  imports: [RouterLink, Breadcrumbs],
  templateUrl: './privacy.html',
  host: { class: 'container page' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Privacy {
  readonly crumbs: Crumb[] = [
    { label: 'Home', path: '/' },
    { label: 'Privacy policy', path: '/privacy' },
  ];
  readonly storage = STORAGE_ITEMS;
  readonly updated = PRIVACY_UPDATED;
  readonly issuesUrl = siteConfig.issuesUrl;
}
