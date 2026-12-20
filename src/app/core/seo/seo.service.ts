import { DOCUMENT } from '@angular/common';
import { Injectable, inject } from '@angular/core';
import { Meta, Title } from '@angular/platform-browser';
import { siteConfig } from './site.config';

export interface SeoData {
  /** Full document title. */
  title: string;
  description: string;
  /** Absolute-path URL this page lives at (query string and fragment are ignored). */
  path: string;
  /** e.g. `noindex`. Omit to leave the page indexable (no robots tag is emitted). */
  robots?: string;
  /** Structured data emitted as a single `application/ld+json` script. */
  jsonLd?: object | object[];
}

const JSON_LD_ID = 'seo-jsonld';

@Injectable({ providedIn: 'root' })
export class SeoService {
  private readonly title = inject(Title);
  private readonly meta = inject(Meta);
  private readonly document = inject(DOCUMENT);

  /** Applies all SEO tags for the page, replacing (never duplicating) any previous values. */
  update(data: SeoData): void {
    const url = this.absoluteUrl(data.path);
    const noindex = /\bnoindex\b/i.test(data.robots ?? '');

    this.title.setTitle(data.title);
    this.meta.updateTag({ name: 'description', content: data.description });

    this.meta.updateTag({ property: 'og:type', content: 'website' });
    this.meta.updateTag({ property: 'og:site_name', content: siteConfig.siteName });
    this.meta.updateTag({ property: 'og:title', content: data.title });
    this.meta.updateTag({ property: 'og:description', content: data.description });
    this.meta.updateTag({ name: 'twitter:card', content: 'summary' });
    this.meta.updateTag({ name: 'twitter:title', content: data.title });
    this.meta.updateTag({ name: 'twitter:description', content: data.description });

    if (data.robots) {
      this.meta.updateTag({ name: 'robots', content: data.robots });
    } else {
      this.meta.removeTag("name='robots'");
    }

    // A noindex page (served for many URLs, e.g. the 404 page) has no canonical URL of its own.
    if (noindex) {
      this.meta.removeTag("property='og:url'");
    } else {
      this.meta.updateTag({ property: 'og:url', content: url });
    }
    this.setCanonical(noindex ? null : url);
    this.setJsonLd(data.jsonLd);
  }

  /** `https://host` + path, without query string, fragment or (except for the root) trailing slash. */
  absoluteUrl(path: string): string {
    const trimmed = path.split(/[?#]/)[0].replace(/^\/+|\/+$/g, '');
    return `${siteConfig.siteUrl}/${trimmed}`;
  }

  private setCanonical(href: string | null): void {
    const head = this.document.head;
    let link = head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (href === null) {
      link?.remove();
      return;
    }
    if (!link) {
      link = this.document.createElement('link');
      link.setAttribute('rel', 'canonical');
      head.appendChild(link);
    }
    link.setAttribute('href', href);
  }

  private setJsonLd(jsonLd: SeoData['jsonLd']): void {
    const head = this.document.head;
    const existing = head.querySelector(`script#${JSON_LD_ID}`);
    if (!jsonLd) {
      existing?.remove();
      return;
    }
    const script = existing ?? this.document.createElement('script');
    script.setAttribute('id', JSON_LD_ID);
    script.setAttribute('type', 'application/ld+json');
    // Escape "<" so the payload can never terminate the script element.
    script.textContent = JSON.stringify(jsonLd).replace(/</g, '\\u003c');
    if (!existing) head.appendChild(script);
  }
}
