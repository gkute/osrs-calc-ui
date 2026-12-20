import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { guides } from '../../../core/data/site-nav';
import { Breadcrumbs, Crumb } from '../../../shared/components/breadcrumbs/breadcrumbs';

@Component({
  selector: 'app-guides-index',
  imports: [RouterLink, Breadcrumbs],
  templateUrl: './guides-index.html',
  host: { class: 'container page' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class GuidesIndex {
  readonly crumbs: Crumb[] = [
    { label: 'Home', path: '/' },
    { label: 'Guides', path: '/guides' },
  ];
  readonly guides = guides;
}
