
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PRODUCTOS_INICIALES } from '../src/productos.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = path.join(ROOT, 'dist');
const BASE_URL = 'https://lumina-tienda.vercel.app';
const BRAND = 'LUMINA';

const slugify = (nombre, id) => {
  const slug = String(nombre)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  return `${slug}-${id}`;
};

const escapeHtml = (value = '') => String(value)
  .replaceAll('&', '&amp;')
  .replaceAll('<', '&lt;')
  .replaceAll('>', '&gt;')
  .replaceAll('"', '&quot;')
  .replaceAll("'", '&#39;');

const cleanText = (value = '') => String(value)
  .replace(/<[^>]*>/g, ' ')
  .replace(/\s+/g, ' ')
  .trim();

const formatPrice = (price) => new Intl.NumberFormat('es-AR', {
  style: 'currency',
  currency: 'ARS',
  maximumFractionDigits: 0,
}).format(Number(price) || 0);

const isOutOfStock = (product) => {
  if (product.sinStock === true) return true;
  const options = product.opciones || product.tonos || product.colores || [];
  const unavailable = product.opcionesSinStock || [];
  return options.length > 0 && options.every((option) => unavailable.includes(option));
};

const categoryText = (product) => Array.isArray(product.categoria)
  ? product.categoria.join(', ')
  : (product.categoria || 'Belleza');

const makeDescription = (product) => {
  const detail = cleanText(product.descripcion || '');
  const text = detail || `${product.nombre}. Descubrí este producto en LUMINA, tienda online de maquillaje y cuidado personal en Córdoba, Argentina.`;
  return text.length > 155 ? `${text.slice(0, 152).trimEnd()}...` : text;
};

const moneyNumber = (price) => Number(price) || 0;

await fs.access(path.join(DIST, 'index.html'));
const baseHtml = await fs.readFile(path.join(DIST, 'index.html'), 'utf8');

const generatedUrls = [];

for (const product of PRODUCTOS_INICIALES) {
  const slug = slugify(product.nombre, product.id);
  const route = `/productos/${slug}/`;
  const canonical = `${BASE_URL}${route}`;
  const title = `${product.nombre} | ${BRAND} - Maquillaje y belleza`;
  const description = makeDescription(product);
  const imagePath = product.imagen || '/og-image.jpg';
  const imageUrl = `${BASE_URL}${imagePath.startsWith('/') ? imagePath : `/${imagePath}`}`;
  const outOfStock = isOutOfStock(product);
  const availability = outOfStock
    ? 'https://schema.org/OutOfStock'
    : 'https://schema.org/InStock';
  const category = categoryText(product);
  const visibleStatus = outOfStock
    ? '<p class="stock stock-out">Producto agotado por el momento</p>'
    : '<p class="stock stock-in">Consultá disponibilidad y opciones en LUMINA</p>';

  const productSchema = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.nombre,
    description,
    image: [imageUrl],
    sku: String(product.id),
    category,
    brand: { '@type': 'Brand', name: BRAND },
    offers: {
      '@type': 'Offer',
      url: canonical,
      priceCurrency: 'ARS',
      price: moneyNumber(product.precio),
      availability,
      itemCondition: 'https://schema.org/NewCondition',
    },
  };

  const headTags = `
    <title>${escapeHtml(title)}</title>
    <meta name="description" content="${escapeHtml(description)}" />
    <meta name="robots" content="index, follow, max-image-preview:large" />
    <link rel="canonical" href="${canonical}" />
    <meta property="og:type" content="product" />
    <meta property="og:site_name" content="LUMINA" />
    <meta property="og:title" content="${escapeHtml(title)}" />
    <meta property="og:description" content="${escapeHtml(description)}" />
    <meta property="og:url" content="${canonical}" />
    <meta property="og:image" content="${imageUrl}" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${escapeHtml(title)}" />
    <meta name="twitter:description" content="${escapeHtml(description)}" />
    <meta name="twitter:image" content="${imageUrl}" />
    <script type="application/ld+json">${JSON.stringify(productSchema).replace(/</g, '\\u003c')}</script>
  `;

  const staticContent = `
    <main class="seo-product">
      <nav aria-label="Navegación"><a href="/">Inicio</a> / <span>${escapeHtml(category)}</span></nav>
      <article>
        <img src="${escapeHtml(imagePath)}" alt="${escapeHtml(product.nombre)}" width="640" height="640" />
        <div>
          <p class="category">${escapeHtml(category)}</p>
          <h1>${escapeHtml(product.nombre)}</h1>
          <p class="price">${escapeHtml(formatPrice(product.precio))}</p>
          <p>${escapeHtml(description)}</p>
          ${visibleStatus}
          <p><a href="/">Ver todos los productos de LUMINA</a></p>
        </div>
      </article>
    </main>
    <style>
      .seo-product{max-width:1000px;margin:32px auto;padding:24px;font-family:Arial,sans-serif;color:#2c2c2c}
      .seo-product nav{font-size:14px;margin-bottom:24px;color:#6e655f}
      .seo-product article{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:32px;align-items:center}
      .seo-product img{display:block;width:100%;height:auto;object-fit:contain;background:#fff;border-radius:16px}
      .seo-product h1{font-size:clamp(28px,4vw,42px);margin:8px 0}
      .seo-product .category{font-size:12px;text-transform:uppercase;letter-spacing:.12em;color:#8c7f78}
      .seo-product .price{font-size:24px;font-weight:700}
      .seo-product .stock{display:inline-block;padding:8px 12px;border-radius:20px;font-size:13px}
      .seo-product .stock-out{background:#eee8e3;color:#5c534e}
      .seo-product .stock-in{background:#f4efea;color:#5c534e}
      @media(max-width:650px){.seo-product article{grid-template-columns:1fr;gap:20px}.seo-product{padding:16px}}
    </style>
  `;

  let html = baseHtml;
  html = html.replace(/<title>[\s\S]*?<\/title>/i, '');
  html = html.replace(/<meta\s+name=["']description["'][^>]*>/i, '');
  html = html.replace(/<meta\s+name=["']robots["'][^>]*>/i, '');
  html = html.replace(/<link\s+rel=["']canonical["'][^>]*>/i, '');
  html = html.replace(/<meta\s+property=["']og:[^>]*>/gi, '');
  html = html.replace(/<meta\s+name=["']twitter:[^>]*>/gi, '');
  html = html.replace(/<script\s+type=["']application\/ld\+json["'][^>]*>[\s\S]*?<\/script>/gi, '');
  html = html.replace('</head>', `${headTags}\n</head>`);
  html = html.replace(/<div id="root"><\/div>/i, `<div id="root">${staticContent}</div>`);

  const outputDirectory = path.join(DIST, 'productos', slug);
  await fs.mkdir(outputDirectory, { recursive: true });
  await fs.writeFile(path.join(outputDirectory, 'index.html'), html, 'utf8');
  generatedUrls.push(canonical);
}

const sitemapUrls = [BASE_URL, ...generatedUrls];
const sitemap = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${sitemapUrls.map((url) => `  <url><loc>${url}</loc></url>`).join('\n')}\n</urlset>\n`;

await fs.writeFile(path.join(DIST, 'sitemap.xml'), sitemap, 'utf8');

const robots = `User-agent: *\nAllow: /\n\nSitemap: ${BASE_URL}/sitemap.xml\n`;
await fs.writeFile(path.join(DIST, 'robots.txt'), robots, 'utf8');

console.log(`SEO: se generaron ${generatedUrls.length} páginas de productos y sitemap.xml.`);
