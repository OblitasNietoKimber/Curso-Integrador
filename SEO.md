# SEO de Loko Brasa

Dominio canónico: https://loko.lenasysabores.store. Negocio: Loko Brasa,
también identificado como Leñas y Sabores, en Carabayllo, Lima, Perú.

## Implementación

- Inicio, carta y promociones reciben títulos y descripciones propios, canonical,
  Open Graph, Twitter Card y JSON-LD de Restaurant/WebSite; las páginas internas
  públicas también incluyen BreadcrumbList.
- El build genera entradas HTML con metadatos y una presentación básica del negocio
  y enlaces rastreables antes de ejecutar React. No es un prerender completo del
  catálogo: los productos, precios y promociones siguen dependiendo de la API.
- React sincroniza los metadatos al navegar, elimina los datos estructurados y el
  canonical en áreas privadas. Las consultas de búsqueda y filtros usan el canonical
  de la carta o promociones para evitar URLs duplicadas.
- El build genera `/robots.txt` y `/sitemap.xml` con las tres páginas públicas.
- Carrito, autenticación y paneles se sirven con `noindex` en HTML y cabecera
  `X-Robots-Tag` en Vercel. No se bloquean en robots.txt para que los buscadores
  puedan leer el noindex. Esto no sustituye los permisos de acceso del backend.
- No se han inventado reseñas, puntuaciones, horarios, teléfono ni dirección de calle.
  La dirección estructurada solo incluye Carabayllo, Lima y Perú, datos confirmados.

## Publicación y posicionamiento local

1. En Vercel usar Root Directory `Front` y `VITE_SITE_URL=https://loko.lenasysabores.store`.
   El código usa este dominio por defecto; una variable permite cambiarlo. Reconstruir
   si cambia. Redirigir otros dominios públicos y HTTP al dominio HTTPS elegido;
   mantener los previews con la protección/noindex del proveedor.
2. Publicar la rama tras revisarla. Estos cambios locales no actualizan Google por sí solos.
3. Verificar el dominio en Google Search Console y enviar
   `https://loko.lenasysabores.store/sitemap.xml`. Inspeccionar las tres URLs públicas
   y pedir indexación. Comprobar que las rutas privadas entreguen `noindex`.
4. Completar y verificar el Perfil de Empresa en Google con nombre real, categoría
   de pollería/restaurante, ubicación exacta, teléfono, horarios, fotos y enlace al sitio.
   Mantener los mismos datos visibles en la web. El teléfono actual del pie parece
   de ejemplo: sustituirlo por el confirmado antes de publicar.
5. Probar el JSON-LD con Rich Results Test y Schema Markup Validator. Falta la calle
   exacta y el teléfono para enriquecer la ficha local; los datos estructurados no
   garantizan resultados enriquecidos.
6. Medir consultas, impresiones y clics en Search Console. El primer puesto no se
   puede garantizar: también intervienen competencia, relevancia, distancia,
   reputación y autoridad del sitio.

## Comprobaciones locales

Desde `Front`: `npm run build`, `npm run lint` y `npm test`.
El HTML generado debe incluir los metadatos sin JavaScript y el sitemap solo debe
contener `/`, `/carta` y `/promociones`. Revisar entradas en `dist/carta/index.html`
y `dist/admin/index.html`. No subir `dist` al repositorio.

Referencias: [SEO para JavaScript](https://developers.google.com/search/docs/crawling-indexing/javascript/javascript-seo-basics),
[sitemaps](https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap),
[datos de negocio local](https://developers.google.com/search/docs/appearance/structured-data/local-business).
