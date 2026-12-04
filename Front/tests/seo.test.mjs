import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DEFAULT_SITE_URL, pageSeo, publicPages, seoHead, siteOrigin, structuredData } from '../src/seo/config.ts';
import { seoPlugin } from '../seo-plugin.js';

test('solo las páginas comerciales son indexables', () => {
  for (const path of Object.keys(publicPages)) assert.equal(pageSeo(path).indexable, true);
  for (const path of ['/admin', '/admin/usuarios', '/cocina/historial', '/mi-cuenta', '/carrito', '/iniciar-sesion', '/desconocida']) {
    assert.equal(pageSeo(path).robots, 'noindex, follow');
    assert.doesNotMatch(seoHead(path, DEFAULT_SITE_URL), /rel="canonical"|application\/ld\+json/);
  }
  assert.equal(pageSeo('/carta/').path, '/carta');
});

test('dominio y datos locales confirmados, sin teléfono ni valoraciones inventadas', () => {
  assert.equal(siteOrigin(DEFAULT_SITE_URL + '/'), DEFAULT_SITE_URL);
  for (const invalid of ['http://example.com', 'https://example.com/path', 'https://user:pass@example.com', 'https://example.com/?a=b']) {
    assert.throws(() => siteOrigin(invalid));
  }
  const data = structuredData(DEFAULT_SITE_URL, '/carta');
  const restaurant = data['@graph'][0];
  assert.equal(restaurant.address.addressLocality, 'Carabayllo');
  assert.ok(restaurant.alternateName.includes('Leñas y Sabores'));
  assert.equal(restaurant.telephone, undefined);
  assert.equal(restaurant.aggregateRating, undefined);
  assert.equal(data['@graph'][2].itemListElement[1].item, DEFAULT_SITE_URL + '/carta');
});

test('build emite HTML público, HTML privado noindex y un sitemap sin áreas privadas', () => {
  const files = {};
  const bundle = { 'index.html': { type: 'asset', source: '<html><head><title>Original</title></head><body><div id="root"></div><script src="/assets/app.js"></script></body></html>' } };
  const origin = 'https://example.com';
  seoPlugin({ VITE_SITE_URL: origin }).generateBundle.call({ emitFile: asset => { files[asset.fileName] = asset.source; } }, {}, bundle);
  assert.match(bundle['index.html'].source, /<h1>Loko Brasa: pollería en Carabayllo, Lima<\/h1>/);
  const titles = new Set();
  for (const path of Object.keys(publicPages)) {
    const html = path === '/' ? bundle['index.html'].source : files[path.slice(1) + '/index.html'];
    titles.add(html.match(/<title>(.*?)<\/title>/)[1]);
    assert.ok(html.includes(`href="${origin}${path}"`));
    assert.match(html, /src="\/assets\/app.js"/);
    assert.equal((html.match(/rel="canonical"/g) || []).length, 1);
    const json = html.match(/type="application\/ld\+json">(.*?)<\/script>/)[1];
    assert.equal(JSON.parse(json)['@context'], 'https://schema.org');
  }
  assert.equal(titles.size, 3);
  assert.match(files['admin/index.html'], /content="noindex, follow"/);
  assert.equal((files['sitemap.xml'].match(/<loc>/g) || []).length, 3);
  assert.doesNotMatch(files['sitemap.xml'], /admin|carrito|mi-cuenta/);
  assert.match(files['robots.txt'], /Sitemap: https:\/\/example.com\/sitemap.xml/);
});

test('Vercel conserva proxy y sirve entradas SEO antes del fallback SPA', () => {
  const config = JSON.parse(readFileSync(new URL('../vercel.json', import.meta.url), 'utf8'));
  assert.equal(config.rewrites[0].source, '/api/:path*');
  const fallback = config.rewrites.at(-1);
  const matcher = new RegExp('^' + fallback.source + '$');
  for (const asset of ['/robots.txt', '/sitemap.xml', '/favicon.png', '/assets/app.js']) assert.equal(matcher.test(asset), false);
  for (const path of ['/carta', '/promociones', '/admin', '/cocina']) {
    assert.equal(config.rewrites.find(rule => rule.source === path).destination, path + '/index.html');
  }
  assert.ok(config.headers.some(rule => rule.source === '/admin/:path*' && rule.headers.some(header => header.key === 'X-Robots-Tag')));
});
