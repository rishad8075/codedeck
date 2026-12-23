/**
 * Renames the downloaded Unsplash files into semantic asset names used by the seed.
 * Run AFTER `node scripts/fetch-images.js`.
 *
 * A handful of menswear outerwear/denim shots come from Pexels instead
 * (see `scripts/fetch-extra-images.js`); their names are listed in EXTRA so this
 * script never removes them when it cleans up unused Unsplash downloads.
 */
const fs = require('fs');
const path = require('path');

const DIR = path.join(__dirname, '..', 'public', 'img', 'products');

const MAP = {
  // id: name
  '1441986300917-64674bd600d8': 'store-interior',
  '1445205170230-053b83016050': 'rack-neutral',
  '1473966968600-fa801b869a1a': 'chinos-model',
  '1487222477894-8943e31ef7b2': 'leather-jacket-model',
  '1488161628813-04466f872be2': 'lookbook-hat',
  '1490481651871-ab68de25d43d': 'rack-white-shirts',
  '1492562080023-ab3db95bfbce': 'lookbook-jacket',
  '1500648767791-00dcc994a43e': 'blazer-portrait',
  '1503341504253-dff4815485f1': 'graphic-tee-model',
  '1506794778202-cad84cf45f1d': 'waffle-portrait',
  '1507003211169-0a1dd7228f2d': 'white-tee-model',
  '1507679799987-c73779587ccf': 'suit-model',
  '1509319117193-57bab727e09d': 'rack-sweaters',
  '1516826957135-700dedea698c': 'sweatshirt-model',
  '1519085360753-af0119f7cbe7': 'suit-portrait',
  '1521119989659-a83eee488004': 'rollneck-beanie',
  '1521369909029-2afed882baee': 'cap-grey',
  '1521572163474-6864f9cf17ab': 'white-tee-torso',
  '1523381210434-271e8be1f52b': 'rack-green-shirts',
  '1524805444758-089113d48a6d': 'watch',
  '1542272604-787c3835535d': 'jeans-folded',
  '1548126032-079a0fb0099d': 'puffer-red',
  '1549298916-b41d501d3772': 'sneaker-brown',
  '1551028719-00167b16eac5': 'leather-jacket-flat',
  '1552374196-c4e7ffc6e126': 'white-tee-ginger',
  '1553062407-98eeb64c6a62': 'backpack',
  '1556821840-3a63f95609a7': 'hoodie-back',
  '1556906781-9a412961c28c': 'sneakers-feet',
  '1562157873-818bc0726f68': 'tees-folded',
  '1576871337622-98d48d1cf531': 'rack-dark',
  '1578768079052-aa76e52ff62e': 'hoodie-brown',
  '1583743814966-8936f5b7be1a': 'black-tee-hanger',
  '1588850561407-ed78c282e89b': 'cap-white',
  '1591047139829-d91aecb6caea': 'bomber-rust',
  '1593030761757-71fae45fa0e7': 'flatlay-outfit',
  '1594938298603-c8148c4dae35': 'suit-blue',
  '1595950653106-6c9ebd614d3a': 'sneakers-white',
  '1596755094514-f87e34085b2c': 'denim-shirt-hanger',
  '1598033129183-c4f50c736f10': 'formal-shirt',
  '1598808503746-f34c53b9323e': 'suit-hanger',
  '1602810318383-e386cc2a3ccf': 'folded-shirts',
  '1603252109303-2751441dd157': 'white-shirt-hanger',
  '1604176354204-9268737828e4': 'jeans-stack',
  '1608231387042-66d1773070a5': 'sneaker-white',
  '1610652492500-ded49ceeb378': 'suit-black',
  '1611312449408-fcece27cdbb7': 'denim-jacket-hanger',
  '1614252369475-531eba835eb1': 'leather-jacket-sunglasses',
  '1617127365659-c47fa864d8bc': 'blazer-black',
  '1617137968427-85924c800a22': 'suit-city',
  '1618354691373-d851c5c3a990': 'black-tee-logo',
  '1620012253295-c15cc3e65df4': 'blue-shirt-model',
  '1620799140188-3b2a02fd9a77': 'hoodie-white',
  '1620799140408-edc6dcb6d633': 'long-sleeve-white',
  '1621072156002-e2fccdc0b176': 'white-shirt-street',
  '1622445275576-721325763afe': 'cap-model',
  '1622519407650-3df9883f76a5': 'black-tee-model',
  '1624222247344-550fb60583dc': 'belt',
};

// Menswear shots downloaded from Pexels by scripts/fetch-extra-images.js.
const EXTRA = [
  'overcoat-brown',
  'overcoat-brown-detail',
  'trench-tan-street',
  'trench-tan-field',
  'denim-street-model',
];

for (const [id, name] of Object.entries(MAP)) {
  const src = path.join(DIR, `${id}.jpg`);
  const dest = path.join(DIR, `${name}.jpg`);
  if (fs.existsSync(src)) {
    if (dest !== src) fs.renameSync(src, dest);
  } else if (!fs.existsSync(dest)) {
    console.log(`⚠ missing source for ${name} (${id})`);
  }
}

// Remove any leftover source files that aren't part of the curated set (women/unrelated photos)
const keep = new Set([...Object.values(MAP), ...EXTRA].map((n) => `${n}.jpg`));
for (const f of fs.readdirSync(DIR)) {
  if (f.endsWith('.jpg') && !keep.has(f)) {
    fs.unlinkSync(path.join(DIR, f));
    console.log(`removed unused: ${f}`);
  }
}
console.log('Image library organized:', [...keep].length, 'assets');
