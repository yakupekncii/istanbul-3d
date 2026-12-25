// Ham haritayı indirir: OpenStreetMap (Overpass) ve binasız arazi modeli (GEDTM30).
import fs from 'node:fs';
import { fromUrl } from 'geotiff';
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

// Yükseklik: binaları ayıklanmış arazi modeli. Dünya dosyası çok büyük, yalnız bizim pencere okunur. Değerler desimetre.
const tif = await (await fromUrl('https://s3.opengeohub.org/global/edtm/gedtm_rf_m_30m_s_20060101_20151231_go_epsg.4326.3855_v20250611.tif')).getImage(0);
const [ox, oy] = tif.getOrigin(), [rx, ry] = tif.getResolution(), pay = 0.004;
const i0 = Math.floor((b - pay - ox) / rx), i1 = Math.ceil((d + pay - ox) / rx), j0 = Math.floor((k + pay - oy) / ry), j1 = Math.ceil((g - pay - oy) / ry);
const [v] = await tif.readRasters({ window: [i0, j0, i1, j1], samples: [0] });
fs.writeFileSync(HAM + 'arazi.json', JSON.stringify({ bati: ox + i0 * rx, kuzey: oy + j0 * ry, rx, ry, w: i1 - i0, h: j1 - j0, v: Array.from(v) }));
console.log('Arazi modeli hazır.');
