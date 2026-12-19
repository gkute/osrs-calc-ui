import { DOCUMENT } from '@angular/common';
import { TestBed } from '@angular/core/testing';
import { SeoService } from './seo.service';

describe('SeoService', () => {
  let service: SeoService;
  let doc: Document;

  const metaContent = (selector: string) =>
    doc.head.querySelector(`meta[${selector}]`)?.getAttribute('content');

  beforeEach(() => {
    doc = TestBed.inject(DOCUMENT);
    doc.head
      .querySelectorAll('meta, link[rel="canonical"], script#seo-jsonld')
      .forEach((e) => e.remove());
    service = TestBed.inject(SeoService);
  });

  it('sets title, description and open graph tags', () => {
    service.update({
      title: 'Mining | Site',
      description: 'Mining description',
      path: '/skills/mining',
    });
    expect(doc.title).toBe('Mining | Site');
    expect(metaContent('name="description"')).toBe('Mining description');
    expect(metaContent('property="og:title"')).toBe('Mining | Site');
    expect(metaContent('property="og:description"')).toBe('Mining description');
    expect(metaContent('property="og:url"')).toBe('https://osrscalctool.com/skills/mining');
    expect(metaContent('name="twitter:card"')).toBe('summary');
  });

  it('builds the canonical URL without query string, fragment or trailing slash', () => {
    service.update({ title: 't', description: 'd', path: '/skills/mining/?level=50&xp=1#top' });
    expect(doc.head.querySelector('link[rel="canonical"]')?.getAttribute('href')).toBe(
      'https://osrscalctool.com/skills/mining',
    );
  });

  it('uses a trailing slash only for the home page', () => {
    expect(service.absoluteUrl('/')).toBe('https://osrscalctool.com/');
    expect(service.absoluteUrl('')).toBe('https://osrscalctool.com/');
    expect(service.absoluteUrl('/faq')).toBe('https://osrscalctool.com/faq');
  });

  it('replaces rather than duplicates tags on a second call', () => {
    service.update({
      title: 'a',
      description: 'first',
      path: '/a',
      jsonLd: { '@type': 'WebSite' },
    });
    service.update({
      title: 'b',
      description: 'second',
      path: '/b',
      jsonLd: { '@type': 'WebPage' },
    });
    expect(doc.head.querySelectorAll('meta[name="description"]').length).toBe(1);
    expect(doc.head.querySelectorAll('meta[property="og:title"]').length).toBe(1);
    expect(doc.head.querySelectorAll('link[rel="canonical"]').length).toBe(1);
    expect(doc.head.querySelectorAll('script#seo-jsonld').length).toBe(1);
    expect(metaContent('name="description"')).toBe('second');
    expect(doc.head.querySelector('link[rel="canonical"]')?.getAttribute('href')).toBe(
      'https://osrscalctool.com/b',
    );
    expect(doc.head.querySelector('script#seo-jsonld')?.textContent).toContain('WebPage');
  });

  it('emits robots noindex when asked and removes it afterwards', () => {
    service.update({ title: 't', description: 'd', path: '/x', robots: 'noindex' });
    expect(metaContent('name="robots"')).toBe('noindex');
    service.update({ title: 't', description: 'd', path: '/y' });
    expect(doc.head.querySelector('meta[name="robots"]')).toBeNull();
  });

  it('emits neither canonical nor og:url for a noindex page, and restores them afterwards', () => {
    service.update({ title: 't', description: 'd', path: '/skills/mining' });
    expect(doc.head.querySelector('link[rel="canonical"]')).not.toBeNull();
    expect(metaContent('property="og:url"')).toBe('https://osrscalctool.com/skills/mining');

    service.update({ title: 't', description: 'd', path: '/nope', robots: 'noindex, nofollow' });
    expect(metaContent('name="robots"')).toBe('noindex, nofollow');
    expect(doc.head.querySelector('link[rel="canonical"]')).toBeNull();
    expect(doc.head.querySelector('meta[property="og:url"]')).toBeNull();

    service.update({ title: 't', description: 'd', path: '/skills/mining' });
    expect(doc.head.querySelector('link[rel="canonical"]')).not.toBeNull();
    expect(metaContent('property="og:url"')).toBe('https://osrscalctool.com/skills/mining');
  });

  it('removes JSON-LD when the next page has none and escapes "<"', () => {
    service.update({ title: 't', description: 'd', path: '/x', jsonLd: { name: '</script><b>' } });
    const text = doc.head.querySelector('script#seo-jsonld')?.textContent ?? '';
    expect(text).not.toContain('</script>');
    expect(JSON.parse(text).name).toBe('</script><b>');
    service.update({ title: 't', description: 'd', path: '/y' });
    expect(doc.head.querySelector('script#seo-jsonld')).toBeNull();
  });
});
