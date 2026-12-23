/**
 * Downloads the supplementary menswear outerwear/denim shots from Pexels into
 * /public/img/products alongside the original Unsplash library.
 *
 * These replace a few early womenswear photos that did not fit the RIFAYI
 * menswear catalogue. Photos are free to use under the Pexels License.
 *
 * Usage:  node scripts/fetch-extra-images.js
 */
const fs = require('fs');
const path = require('path');

const OUT = path.join(__dirname, '..', 'public', 'img', 'products');

const IMAGES = [
  // Man in a brown double-breasted wool overcoat on a city street (hero + Wool Blend Overcoat)
  { id: '18726865', name: 'overcoat-brown', width: 1100, credit: 'Gursher Gill' },
  // Close-up of the same brown overcoat (gallery detail)
  { id: '18726863', name: 'overcoat-brown-detail', width: 1000, credit: 'Gursher Gill' },
  // Man in a beige trench coat walking down a tree-lined street (Tan Trench Coat + lookbook)
  { id: '10995370', name: 'trench-tan-street', width: 1100, credit: 'Oguz Inan' },
  // Man in a beige trench coat with plaid lining, standing in a field (gallery detail)
  { id: '12056628', name: 'trench-tan-field', width: 1000, credit: 'Elina Volkova' },
  // Man in a denim jacket and jeans on a city street (Classic Denim Trucker Jacket)
  { id: '31988321', name: 'denim-street-model', width: 1000, credit: 'Fernando Huelgas' },
];

async function download(item) {
  const url = `https://images.pexels.com/photos/${item.id}/pexels-photo-${item.id}.jpeg?auto=compress&cs=tinysrgb&w=${item.width}`;
  const res = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0' } });
  const type = res.headers.get('content-type') || '';
  if (!res.ok || !type.startsWith('image/')) {
    throw new Error(`HTTP ${res.status} (${type})`);
  }
  const buf = Buffer.from(await res.arrayBuffer());
  fs.writeFileSync(path.join(OUT, `${item.name}.jpg`), buf);
  console.log(`✔ ${item.name}.jpg -> ${(buf.length / 1024).toFixed(0)} KB  (Pexels #${item.id}, ${item.credit})`);
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  let failed = 0;
  for (const item of IMAGES) {
    try {
      await download(item);
    } catch (err) {
      failed++;
      console.error(`✖ ${item.name} (${item.id}): ${err.message}`);
    }
  }
  console.log(`Done. ${IMAGES.length - failed}/${IMAGES.length} images saved to public/img/products.`);
  process.exit(failed ? 1 : 0);
})();
