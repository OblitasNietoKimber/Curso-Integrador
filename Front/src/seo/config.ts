export const DEFAULT_SITE_URL = 'https://loko.lenasysabores.store';
export const BRAND = 'Loko Brasa';
export const ROBOTS_PUBLIC = 'index, follow, max-image-preview:large';
export const ROBOTS_PRIVATE = 'noindex, follow';

export const publicPages: Record<string, { title: string; description: string; heading: string }> = {
  '/': {
    title: 'Loko Brasa | Pollería en Carabayllo, Lima | Leñas y Sabores',
    description: 'Disfruta pollo a la brasa, parrillas y comida peruana en Loko Brasa, Leñas y Sabores, en Carabayllo, Lima. Consulta nuestra carta y promociones.',
    heading: 'Loko Brasa: pollería en Carabayllo, Lima',
  },
  '/carta': {
    title: 'Carta de pollos a la brasa y parrillas | Loko Brasa',
    description: 'Explora la carta de Loko Brasa en Carabayllo: pollo a la brasa, parrillas, chaufas, saltados y combos para compartir. Leñas y Sabores, Lima.',
    heading: 'Carta de pollos a la brasa y parrillas',
  },
  '/promociones': {
    title: 'Promociones de pollo a la brasa en Carabayllo | Loko Brasa',
    description: 'Consulta las promociones vigentes de Loko Brasa, Leñas y Sabores: pollo a la brasa y combos para disfrutar en Carabayllo, Lima.',
    heading: 'Promociones de Loko Brasa',
  },
};

export function siteOrigin(value = DEFAULT_SITE_URL): string {
  const url = new URL(value);
  if (url.protocol !== 'https:' || url.username || url.password || url.pathname !== '/' || url.search || url.hash) {
    throw new Error('VITE_SITE_URL debe ser un origen HTTPS sin ruta, credenciales ni parámetros.');
  }
  return url.origin;
}

export function pageSeo(path: string) {
  const normalized = path.replace(/\/$/, '') || '/';
  const page = publicPages[normalized];
  return {
    ...page,
    title: page?.title ?? `Área de clientes y personal | ${BRAND}`,
    description: page?.description ?? 'Acceso a pedidos, cuenta y herramientas de gestión de Loko Brasa.',
    path: normalized,
    indexable: Boolean(page),
    robots: page ? ROBOTS_PUBLIC : ROBOTS_PRIVATE,
  };
}

export function structuredData(origin: string, path: string) {
  const restaurantId = `${origin}/#restaurant`;
  const restaurant = {
    '@type': 'Restaurant', '@id': restaurantId,
    name: BRAND, alternateName: ['Leñas y Sabores', 'Loko Brasa Leñas y Sabores'],
    url: `${origin}/`, image: `${origin}/images/home/hero-1080.webp`,
    logo: `${origin}/images/logo.webp`,
    description: publicPages['/'].description,
    servesCuisine: ['Pollo a la brasa', 'Parrillas', 'Comida peruana'],
    hasMenu: `${origin}/carta`,
    address: { '@type': 'PostalAddress', addressLocality: 'Carabayllo', addressRegion: 'Lima', addressCountry: 'PE' },
  };
  const graph: unknown[] = [restaurant, {
    '@type': 'WebSite', '@id': `${origin}/#website`, url: `${origin}/`,
    name: BRAND, alternateName: 'Leñas y Sabores', inLanguage: 'es-PE', publisher: { '@id': restaurantId },
  }];
  if (path !== '/' && publicPages[path]) {
    graph.push({ '@type': 'BreadcrumbList', itemListElement: [
      { '@type': 'ListItem', position: 1, name: BRAND, item: `${origin}/` },
      { '@type': 'ListItem', position: 2, name: publicPages[path].heading, item: `${origin}${path}` },
    ] });
  }
  return { '@context': 'https://schema.org', '@graph': graph };
}

export function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]!);
}

export function seoHead(path: string, origin: string): string {
  const page = pageSeo(path);
  const url = `${origin}${page.path}`;
  return `<title>${escapeHtml(page.title)}</title>
    <meta name="description" content="${escapeHtml(page.description)}" />
    <meta name="robots" content="${page.robots}" />
    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="${BRAND}" />
    <meta property="og:locale" content="es_PE" />
    <meta property="og:title" content="${escapeHtml(page.title)}" />
    <meta property="og:description" content="${escapeHtml(page.description)}" />
    <meta property="og:image" content="${origin}/images/home/hero-1080.webp" />
    <meta property="og:image:alt" content="Pollo a la brasa de Loko Brasa" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${escapeHtml(page.title)}" />
    <meta name="twitter:description" content="${escapeHtml(page.description)}" />
    <meta name="twitter:image" content="${origin}/images/home/hero-1080.webp" />
    ${page.indexable ? `<link rel="canonical" href="${url}" /><meta property="og:url" content="${url}" />
    <script id="seo-structured-data" type="application/ld+json">${JSON.stringify(structuredData(origin, page.path)).replace(/</g, '\\u003c')}</script>` : ''}`;
}
