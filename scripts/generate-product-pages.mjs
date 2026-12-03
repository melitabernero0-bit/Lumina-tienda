
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PRODUCTOS_INICIALES } from '../src/productos.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const root = path.resolve(__dirname, '..');
const dist = path.join(root, 'dist');
const productosDir = path.join(dist, 'productos');

const urlBase = 'https://lumina-tienda.vercel.app';

function crearSlugProducto(nombre, id) {
  const slug = nombre
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

  return `${slug}-${id}`;
}

function escaparHtml(valor = '') {
  return String(valor)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function escaparJson(valor) {
  return JSON.stringify(valor).replace(/</g, '\\u003c');
}

const archivoInicio = path.join(dist, 'index.html');

if (!fs.existsSync(archivoInicio)) {
  throw new Error('No se encontró dist/index.html. Primero debe ejecutarse Vite.');
}

const htmlInicio = fs.readFileSync(archivoInicio, 'utf8');

fs.rmSync(productosDir, { recursive: true, force: true });
fs.mkdirSync(productosDir, { recursive: true });

const urls = [`${urlBase}/`];

for (const producto of PRODUCTOS_INICIALES) {
  const slug = crearSlugProducto(producto.nombre, producto.id);
  const ruta = `/productos/${slug}/`;
  const url = `${urlBase}${ruta}`;
  const carpeta = path.join(productosDir, slug);

  fs.mkdirSync(carpeta, { recursive: true });

  const descripcion = producto.descripcion?.trim()
    ? producto.descripcion.trim().replace(/\s+/g, ' ')
    : `${producto.nombre}. Encontralo en Lumina Beauty, tienda online en Córdoba Capital.`;

  const imagen = producto.imagen
    ? new URL(producto.imagen, `${urlBase}/`).href
    : undefined;

  const datosProducto = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: producto.nombre,
    description: descripcion,
    image: imagen,
    brand: {
      '@type': 'Brand',
      name: 'Lumina Beauty'
    },
    offers: {
      '@type': 'Offer',
      url,
      priceCurrency: 'ARS',
      price: producto.precio,
      seller: {
        '@type': 'Organization',
        name: 'Lumina Beauty'
      }
    }
  };

  let html = htmlInicio;

  html = html.replace(
    /<title>[\s\S]*?<\/title>/i,
    `<title>${escaparHtml(producto.nombre)} | LUMINA</title>`
  );

  html = html.replace(
    /<meta\s+name=["']description["'][^>]*>/i,
    `<meta name="description" content="${escaparHtml(descripcion.slice(0, 155))}">`
  );

  html = html.replace(
    /<link\s+rel=["']canonical["'][^>]*>/i,
    `<link rel="canonical" href="${url}">`
  );

  html = html.replace(
    /<\/head>/i,
    `<meta property="og:type" content="product">
<meta property="og:title" content="${escaparHtml(producto.nombre)} | LUMINA">
<meta property="og:description" content="${escaparHtml(descripcion.slice(0, 155))}">
<meta property="og:url" content="${url}">
${imagen ? `<meta property="og:image" content="${escaparHtml(imagen)}">` : ''}
<script type="application/ld+json">${escaparJson(datosProducto)}</script>
</head>`
  );

  fs.writeFileSync(path.join(carpeta, 'index.html'), html, 'utf8');
  urls.push(url);
}

const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((url) => `  <url>
    <loc>${url}</loc>
  </url>`).join('\n')}
</urlset>`;

fs.writeFileSync(path.join(dist, 'sitemap.xml'), sitemap, 'utf8');

const robots = `User-agent: *
Allow: /

Sitemap: ${urlBase}/sitemap.xml
`;

fs.writeFileSync(path.join(dist, 'robots.txt'), robots, 'utf8');

console.log(`SEO: se generaron ${PRODUCTOS_INICIALES.length} páginas de productos y ${urls.length} URLs en el sitemap.`);
