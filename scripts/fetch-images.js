/**
 * Downloads the RIFAYI image library from Unsplash into /public/img so the
 * store works offline and images never break at runtime.
 *
 * Usage:  node scripts/fetch-images.js
 */
const fs = require('fs');
const path = require('path');

const OUT_PRODUCTS = path.join(__dirname, '..', 'public', 'img', 'products');
const OUT_EDITORIAL = path.join(__dirname, '..', 'public', 'img', 'editorial');

// Candidate Unsplash photo IDs (menswear / editorial fashion).
// Script downloads what exists and reports what failed.
const CANDIDATES = [
  '1507003211169-0a1dd7228f2d',
  '1500648767791-00dcc994a43e',
  '1521572163474-6864f9cf17ab',
  '1523381210434-271e8be1f52b',
  '1596755094514-f87e34085b2c',
  '1602810318383-e386cc2a3ccf',
  '1598033129183-c4f50c736f10',
  '1620012253295-c15cc3e65df4',
  '1618354691373-d851c5c3a990',
  '1583743814966-8936f5b7be1a',
  '1617137968427-85924c800a22',
  '1610652492500-ded49ceeb378',
  '1551028719-00167b16eac5',
  '1591047139829-d91aecb6caea',
  '1544022613-e87ca75a784a',
  '1539533018447-63fcce2678e3',
  '1548126032-079a0fb0099d',
  '1617127365659-c47fa864d8bc',
  '1507679799987-c73779587ccf',
  '1594938298603-c8148c4dae35',
  '1593030761757-71fae45fa0e7',
  '1516826957135-700dedea698c',
  '1488161628813-04466f872be2',
  '1492562080023-ab3db95bfbce',
  '1503342217505-b0a15ec3261c',
  '1519085360753-af0119f7cbe7',
  '1506794778202-cad84cf45f1d',
  '1441986300917-64674bd600d8',
  '1445205170230-053b83016050',
  '1490481651871-ab68de25d43d',
  '1469334031218-e382a71b716b',
  '1496747611176-843222e1e57c',
  '1539109136881-3be0616acf4b',
  '1487222477894-8943e31ef7b2',
  '1552374196-c4e7ffc6e126',
  '1562157873-818bc0726f68',
  '1603252109303-2751441dd157',
  '1620799140408-edc6dcb6d633',
  '1611312449408-fcece27cdbb7',
  '1608063615781-e2ef8c73d114',
  '1473966968600-fa801b869a1a',
  '1542272604-787c3835535d',
  '1541099649105-f69ad21f3246',
  '1604176354204-9268737828e4',
  '1576871337622-98d48d1cf531',
  '1620799140188-3b2a02fd9a77',
  '1556821840-3a63f95609a7',
  '1578768079052-aa76e52ff62e',
  '1524805444758-089113d48a6d',
  '1553062407-98eeb64c6a62',
  '1521369909029-2afed882baee',
  '1588850561407-ed78c282e89b',
  '1549298916-b41d501d3772',
  '1595950653106-6c9ebd614d3a',
  '1556906781-9a412961c28c',
  '1543163521-1bf539c55dd2',
  '1509319117193-57bab727e09d',
  '1521119989659-a83eee488004',
  '1503341504253-dff4815485f1',
  '1520975954732-35dd22299614',
  '1614252369475-531eba835eb1',
  '1617137984095-74e8e872e651',
  '1598808503746-f34c53b9323e',
  '1618195316124-16e4b28120c1',
  '1621072156002-e2fccdc0b176',
  '1608231387042-66d1773070a5',
  '1624222247344-550fb60583dc',
  '1622519407650-3df9883f76a5',
  '1609505848912-b7c3b8b4beda',
  '1622445275576-721325763afe',
  '1615886615485-09c7f8f74c05',
];

async function download(id, file, width = 900) {
  const url = `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=${width}&q=80`;
  try {
    const res = await fetch(url, { redirect: 'follow' });
    if (!res.ok) return false;
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length < 4000) return false;
    fs.writeFileSync(file, buf);
    return true;
  } catch (e) {
    return false;
  }
}

(async () => {
  fs.mkdirSync(OUT_PRODUCTS, { recursive: true });
  fs.mkdirSync(OUT_EDITORIAL, { recursive: true });

  const ok = [];
  const failed = [];
  const pool = [...CANDIDATES];
  const worker = async () => {
    while (pool.length) {
      const id = pool.shift();
      const file = path.join(OUT_PRODUCTS, `${id}.jpg`);
      if (fs.existsSync(file) && fs.statSync(file).size > 4000) {
        ok.push(id);
        continue;
      }
      const success = await download(id, file);
      (success ? ok : failed).push(id);
      console.log(`${success ? '✔' : '✖'} ${id}`);
    }
  };
  await Promise.all(Array.from({ length: 6 }, worker));
  fs.writeFileSync(
    path.join(__dirname, 'image-manifest.json'),
    JSON.stringify({ downloaded: ok, failed }, null, 2)
  );
  console.log(`\nDone. ${ok.length} downloaded, ${failed.length} failed.`);
})();
