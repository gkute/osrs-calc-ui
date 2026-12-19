import { DOCUMENT } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  OnDestroy,
  effect,
  inject,
  input,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { siteConfig } from '../../../core/seo/site.config';

export interface Crumb {
  label: string;
  /** Absolute app path, e.g. `/skills`. The last crumb is the current page. */
  path: string;
}

/** schema.org BreadcrumbList for the trail. */
export function breadcrumbJsonLd(items: readonly Crumb[]): object {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((crumb, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: crumb.label,
      item: `${siteConfig.siteUrl}${crumb.path === '/' ? '/' : crumb.path}`,
    })),
  };
}

const SCRIPT_SELECTOR = 'script[data-breadcrumbs]';

/** A breadcrumb trail (visible `<nav>`) that also publishes a BreadcrumbList as JSON-LD in the head. */
@Component({
  selector: 'app-breadcrumbs',
  imports: [RouterLink],
  templateUrl: './breadcrumbs.html',
  styleUrl: './breadcrumbs.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Breadcrumbs implements OnDestroy {
  private readonly document = inject(DOCUMENT);
  private script: HTMLScriptElement | null = null;

  readonly items = input.required<readonly Crumb[]>();

  constructor() {
    effect(() => this.publish(this.items()));
  }

  ngOnDestroy(): void {
    this.script?.remove();
  }

  private publish(items: readonly Crumb[]): void {
    const head = this.document.head;
    if (!this.script) {
      // Drop a copy left by the prerendered page (or a previous page) before adding ours.
      head.querySelectorAll(SCRIPT_SELECTOR).forEach((stale) => stale.remove());
      this.script = this.document.createElement('script');
      this.script.setAttribute('type', 'application/ld+json');
      this.script.setAttribute('data-breadcrumbs', '');
      head.appendChild(this.script);
    }
    // Escape "<" so the payload can never terminate the script element.
    this.script.textContent = JSON.stringify(breadcrumbJsonLd(items)).replace(/</g, '\\u003c');
  }
}
