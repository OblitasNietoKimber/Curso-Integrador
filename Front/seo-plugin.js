import { escapeHtml, publicPages, seoHead, siteOrigin } from './src/seo/config.ts';

const privateRoutes = ['/carrito', '/iniciar-sesion', '/registrarse', '/recuperar-contrasena', '/restablecer-contrasena', '/mi-cuenta', '/admin', '/caja', '/cocina'];

// Emit real HTML entries so crawlers and social previews receive route-specific metadata
// without needing JavaScript. Product availability/prices still come from the live API.
export function seoPlugin(env) {
  const origin = siteOrigin(env.VITE_SITE_URL || undefined);
  return {
    name: 'loko-brasa-seo',
    enforce: 'post',
    generateBundle(_options, bundle) {
      const entry = bundle['index.html'];
      if (!entry || entry.type !== 'asset') throw new Error('No se encontró index.html para generar SEO.');
      const template = String(entry.source);
      for (const path of [...Object.keys(publicPages), ...privateRoutes]) {
        const page = publicPages[path];
        const fallback = page ? `<main><h1>${escapeHtml(page.heading)}</h1><p>${escapeHtml(page.description)}</p><p>Loko Brasa · Leñas y Sabores · Carabayllo, Lima, Perú.</p><nav aria-label="Navegación principal"><a href="/">Inicio</a> · <a href="/carta">Carta</a> · <a href="/promociones">Promociones</a></nav></main>` : '';
        const html = template.replace(/<title>[\s\S]*?<\/title>/, seoHead(path, origin))
          .replace('<div id="root"></div>', `<div id="root">${fallback}</div>`);
        if (path === '/') entry.source = html;
        else this.emitFile({ type: 'asset', fileName: `${path.slice(1)}/index.html`, source: html });
      }
      this.emitFile({ type: 'asset', fileName: 'sitemap.xml', source: `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${Object.keys(publicPages).map(path => `<url><loc>${escapeHtml(origin + path)}</loc></url>`).join('')}</urlset>\n` });
      this.emitFile({ type: 'asset', fileName: 'robots.txt', source: `User-agent: *\nAllow: /\n\nSitemap: ${origin}/sitemap.xml\n` });
    },
  };
}
