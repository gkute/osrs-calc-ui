import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { dataUpdatedDate } from '../../../core/data/site-nav';
import { calculatorSlugs } from '../../../core/data/skills';
import { siteConfig } from '../../../core/seo/site.config';
import { Breadcrumbs, Crumb } from '../../../shared/components/breadcrumbs/breadcrumbs';

@Component({
  selector: 'app-about',
  imports: [RouterLink, Breadcrumbs],
  templateUrl: './about.html',
  host: { class: 'container page' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class About {
  readonly crumbs: Crumb[] = [
    { label: 'Home', path: '/' },
    { label: 'About', path: '/about' },
  ];
  readonly siteName = siteConfig.siteName;
  readonly calculatorCount = calculatorSlugs.length;
  readonly dataUpdated = dataUpdatedDate;
}
