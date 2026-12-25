// Adı olan yerleri (dükkân, okul, otel, müze, kurum) OpenStreetMap'ten indirir: veri/ham/isim.json
import fs from 'node:fs';
import { BOLGE } from './bolge.mjs';
const { guney: g, bati: b, kuzey: k, dogu: d } = BOLGE, s = `[out:json][timeout:90][bbox:${g},${b},${k},${d}];(nwr["name"]["shop"];nwr["name"]["amenity"];nwr["name"]["tourism"];nwr["name"]["office"];nwr["name"]["craft"];nwr["name"]["leisure"~"fitness|sports"];nwr["name"]["historic"];);out tags center;`;
for (const u of ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter']) {
  try { const r = await fetch(u, { method: 'POST', headers: { 'User-Agent': 'asset-fetch/1.0', 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'data=' + encodeURIComponent(s), signal: AbortSignal.timeout(50000) }); if (!r.ok) throw Error(r.status); const m = await r.text(), j = JSON.parse(m); if (!j.elements.length) throw Error('bos'); fs.writeFileSync('veri/ham/isim.json', m); console.log(u, j.elements.length); break; } catch (e) { console.log(u, String(e)); }
}
