// Ham haritayı indirir: OpenStreetMap (Overpass) ve açık yükseklik karoları (Terrarium).
import fs from 'node:fs';
import { BOLGE } from './bolge.mjs';

const HAM = 'veri/ham/';
fs.mkdirSync(HAM, { recursive: true });
const { guney: g, bati: b, kuzey: k, dogu: d } = BOLGE;

const sorgu = `[out:json][timeout:170][bbox:${g},${b},${k},${d}];
(way["highway"];way["building"];relation["building"];way["building:part"];way["natural"~"coastline|water|wood|scrub"];relation["natural"="water"];way["leisure"~"park|garden"];relation["leisure"~"park|garden"];way["landuse"~"grass|forest|cemetery"];way["railway"="tram"];way["man_made"~"pier|bridge"];way["historic"];node["natural"="tree"];node["highway"~"traffic_signals|street_lamp"];);
out body geom;`;
const ek = `[out:json][timeout:120][bbox:${g},${b},${k},${d}];
(node["highway"~"crossing|traffic_signals"];node["railway"="tram_stop"];way["railway"="platform"];way["public_transport"="platform"];);
out body geom;`;
for (const [sorgu_, dosya] of [[sorgu, 'osm.json'], [ek, 'osm2.json']]) {
let tamam = false;
for (const u of ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter']) {
  try {
    const r = await fetch(u, { method: 'POST', headers: { 'User-Agent': 'istanbul-3d-harita/0.1', 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'data=' + encodeURIComponent(sorgu_) });
    if (!r.ok) { console.log(u, r.status); continue; }
    const metin = await r.text(); JSON.parse(metin);
    fs.writeFileSync(HAM + dosya, metin); console.log(dosya, metin.length); tamam = true; break;
  } catch (e) { console.log(u, e.message); }
}
if (!tamam) { console.error('Harita indirilemedi, biraz sonra yeniden dene.'); process.exit(1); }
}

const N = 2 ** 14, kx = l => Math.floor((l + 180) / 360 * N);
const ky = a => { const r = a * Math.PI / 180; return Math.floor((1 - Math.asinh(Math.tan(r)) / Math.PI) / 2 * N); };
for (let i = kx(b - 0.002); i <= kx(d + 0.002); i++) for (let j = ky(k + 0.002); j <= ky(g - 0.002); j++) {
  const r = await fetch(`https://s3.amazonaws.com/elevation-tiles-prod/terrarium/14/${i}/${j}.png`);
  if (!r.ok) throw new Error('Yükseklik karosu alınamadı: ' + i + '/' + j);
  fs.writeFileSync(`${HAM}y_${i}_${j}.png`, Buffer.from(await r.arrayBuffer()));
}
console.log('Yükseklik karoları hazır.');
