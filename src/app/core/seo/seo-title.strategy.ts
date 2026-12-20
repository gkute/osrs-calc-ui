import { Injectable, inject } from '@angular/core';
import { ActivatedRouteSnapshot, RouterStateSnapshot, TitleStrategy } from '@angular/router';
import { SeoData, SeoService } from './seo.service';
import { siteConfig } from './site.config';

/** The route-level SEO fields; the document title and canonical path come from the router. */
export type RouteSeo = Partial<Pick<SeoData, 'description' | 'robots' | 'jsonLd'>>;

export const DEFAULT_DESCRIPTION =
  'Free Old School RuneScape skill calculators. Look up your hiscores and see how much XP you need for your goal level, with every training method sorted by level and XP.';

/**
 * Builds the page title from the route `title` (suffixed with the site name) and applies the
 * deepest route's `data.seo` (description, robots, JSON-LD) through {@link SeoService}.
 */
@Injectable({ providedIn: 'root' })
export class SeoTitleStrategy extends TitleStrategy {
  private readonly seo = inject(SeoService);

  override updateTitle(snapshot: RouterStateSnapshot): void {
    const routeTitle = this.buildTitle(snapshot);
    const data = this.deepestSeoData(snapshot);
    const title = !routeTitle
      ? `${siteConfig.siteName} - Old School RuneScape Skill Calculators`
      : routeTitle.includes(siteConfig.siteName)
        ? routeTitle
        : `${routeTitle} | ${siteConfig.siteName}`;

    this.seo.update({
      title,
      description: data.description ?? DEFAULT_DESCRIPTION,
      path: snapshot.url,
      robots: data.robots,
      jsonLd: data.jsonLd,
    });
  }

  private deepestSeoData(snapshot: RouterStateSnapshot): RouteSeo {
    let route: ActivatedRouteSnapshot = snapshot.root;
    while (route.firstChild) route = route.firstChild;
    return (route.data['seo'] as RouteSeo | undefined) ?? {};
  }
}
