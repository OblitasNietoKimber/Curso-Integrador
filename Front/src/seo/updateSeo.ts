import { BRAND, pageSeo, siteOrigin, structuredData } from './config';

export function updateSeo(path: string) {
  const page = pageSeo(path);
  const origin = siteOrigin(import.meta.env.VITE_SITE_URL || undefined);
  document.title = page.title;
  function meta(key: string, content: string, property = false) {
    const attribute = property ? 'property' : 'name';
    let element = document.head.querySelector<HTMLMetaElement>(`meta[${attribute}="${key}"]`);
    if (!element) { element = document.createElement('meta'); element.setAttribute(attribute, key); document.head.append(element); }
    element.content = content;
  }
  meta('description', page.description);
  meta('robots', page.robots);
  meta('og:title', page.title, true);
  meta('og:description', page.description, true);
  meta('og:type', 'website', true);
  meta('og:locale', 'es_PE', true);
  meta('og:site_name', BRAND, true);
  meta('og:image', `${origin}/images/home/hero-1080.webp`, true);
  meta('twitter:card', 'summary_large_image');
  meta('twitter:title', page.title);
  meta('twitter:description', page.description);
  meta('twitter:image', `${origin}/images/home/hero-1080.webp`);
  document.head.querySelector('link[rel="canonical"]')?.remove();
  document.head.querySelector('meta[property="og:url"]')?.remove();
  document.getElementById('seo-structured-data')?.remove();
  if (page.indexable) {
    const canonical = document.createElement('link');
    canonical.rel = 'canonical'; canonical.href = `${origin}${page.path}`; document.head.append(canonical);
    meta('og:url', canonical.href, true);
    const script = document.createElement('script');
    script.id = 'seo-structured-data'; script.type = 'application/ld+json';
    script.textContent = JSON.stringify(structuredData(origin, page.path)); document.head.append(script);
  }
}
