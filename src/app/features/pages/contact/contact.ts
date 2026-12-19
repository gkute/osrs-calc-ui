import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { siteConfig } from '../../../core/seo/site.config';
import { Breadcrumbs, Crumb } from '../../../shared/components/breadcrumbs/breadcrumbs';

@Component({
  selector: 'app-contact',
  imports: [RouterLink, Breadcrumbs],
  templateUrl: './contact.html',
  host: { class: 'container page' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Contact {
  readonly crumbs: Crumb[] = [
    { label: 'Home', path: '/' },
    { label: 'Contact', path: '/contact' },
  ];
  readonly issuesUrl = siteConfig.issuesUrl;
  /** Empty until the operator supplies a public address; the mailto link is only rendered when set. */
  readonly email = siteConfig.contactEmail;
}
