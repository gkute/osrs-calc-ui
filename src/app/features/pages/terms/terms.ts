import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Breadcrumbs, Crumb } from '../../../shared/components/breadcrumbs/breadcrumbs';

export const TERMS_UPDATED = '2026-12-19';

@Component({
  selector: 'app-terms',
  imports: [RouterLink, Breadcrumbs],
  templateUrl: './terms.html',
  host: { class: 'container page' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Terms {
  readonly crumbs: Crumb[] = [
    { label: 'Home', path: '/' },
    { label: 'Terms of use', path: '/terms' },
  ];
  readonly updated = TERMS_UPDATED;
}
