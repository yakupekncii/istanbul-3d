// Kapalıçarşı: haritadaki dış sınır ve üstü örtülü sokaklardan yürünebilir bir plan çıkarır.
import { cikar, kesis, cokgen, kalinlastir, birles, genislet, sadelestir, halkaYaz } from './yuzey.mjs';

const GENIS = { 'Kalpakçılarbaşı': [7.6, 4.7], 'Yağlıkçılar': [5.4, 4.3], 'Fesçiler': [5.2, 4.3], 'Halıcılar': [4.8, 4.2], 'Kuyumcular': [5, 4.2], 'Yorgancılar': [4.8, 4.2], 'Sipahi': [4.8, 4.2], 'Takkeciler': [4.8, 4.2], 'Keseciler': [4.8, 4.2], 'Cevahir Bedesteni': [4.4, 4.6] };
export const icte = (P, x, z) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > z) !== (P[j][1] > z) && x < (P[j][0] - P[i][0]) * (z - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) c = !c; return c; };

export function carsiPlani(osm, metre) {
  const K = osm.find(o => o.type === 'way' && /^Kapal[ıi] ?[ÇC]ar[şs][ıi]$/i.test(o.tags?.name || '') && o.geometry && o.tags.amenity === 'marketplace'); if (!K) return null;
  const dis = K.geometry.slice(0, -1).map(p => metre(p.lat, p.lon)), kis = s => (s || '').replace('Kalpakçilar', 'Kalpakçılar').split(';')[0].replace(/ (Sokağı|Caddesi|Sokak)$/, '');
  let l = osm.filter(o => o.type === 'way' && /^(pedestrian|footway|steps)$/.test(o.tags?.highway || '') && o.geometry.length > 1).map(o => ({ id: o.id, ad: o.tags.name?.replace('Kalpakçilar', 'Kalpakçılar') || '', p: o.geometry.map(p => metre(p.lat, p.lon)), n: [...o.nodes], acik: !(o.tags.tunnel || o.tags.covered) })).filter(o => o.p.some((q, i) => icte(dis, ...q) || (i && icte(dis, (q[0] + o.p[i - 1][0]) / 2, (q[1] + o.p[i - 1][1]) / 2))));
  const icteki = new Set(l.filter(o => icte(dis, ...o.p[o.p.length >> 1]) || icte(dis, ...o.p[0])).map(o => o.id));
  // aynı sokağın arka arkaya gelen parçalarını birleştir
  for (let ok = true; ok;) { ok = false; dis_: for (const a of l) for (const b of l) { if (a === b || a.ad !== b.ad || a.acik !== b.acik || !a.ad) continue; const bas = b.n[0] === a.n.at(-1) ? b : b.n.at(-1) === a.n.at(-1) ? { p: [...b.p].reverse(), n: [...b.n].reverse() } : null; if (!bas) continue; const u = a.p.at(-2), v = a.p.at(-1), w = bas.p[1], c = ((v[0] - u[0]) * (w[0] - v[0]) + (v[1] - u[1]) * (w[1] - v[1])) / Math.hypot(v[0] - u[0], v[1] - u[1]) / Math.hypot(w[0] - v[0], w[1] - v[1]); if (c < 0.5) continue; a.p.push(...bas.p.slice(1)); a.n.push(...bas.n.slice(1)); l = l.filter(o => o !== b); ok = true; break dis_; } }
  for (const s of l) [s.w, s.hs] = s.acik ? [4.5, 0] : GENIS[kis(s.ad)] || [3.7, 3.9];
  // sınırın dışına taşan ucu kes; orası kapı olur
  const kes = (a, b) => { let en = null; dis.forEach((c, i) => { const d = dis[(i + 1) % dis.length], rx = b[0] - a[0], rz = b[1] - a[1], sx = d[0] - c[0], sz = d[1] - c[1], q = rx * sz - rz * sx; if (Math.abs(q) < 1e-9) return; const t = ((c[0] - a[0]) * sz - (c[1] - a[1]) * sx) / q, u = ((c[0] - a[0]) * rz - (c[1] - a[1]) * rx) / q; if (t >= 0 && t <= 1 && u >= 0 && u <= 1 && (en === null || t < en)) en = t; }); return en; };
  const uzat = (p, son, d) => { const a = son ? p.at(-1) : p[0], b = son ? p.at(-2) : p[1], L = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1; a[0] += (a[0] - b[0]) / L * d; a[1] += (a[1] - b[1]) / L * d; };
  const son = [];
  for (const s of l) {
    let par = null; const cik = []; s.p.forEach((q, i) => {
      const ic = icte(dis, ...q); if (i) { let a = s.p[i - 1], t; for (let k = 0; k < 6 && (t = kes(a, q)) !== null; k++) { const m = [a[0] + (q[0] - a[0]) * t, a[1] + (q[1] - a[1]) * t]; if (par) { par.p.push(m); par.k[1] = 1; cik.push(par); par = null; } else par = { p: [m], k: [1, 0], n: [] }; const L = Math.hypot(q[0] - a[0], q[1] - a[1]) || 1; a = [m[0] + (q[0] - a[0]) / L * 0.01, m[1] + (q[1] - a[1]) / L * 0.01]; } }
      if (ic) { par ||= { p: [], k: [0, 0], n: [] }; par.p.push([...q]); par.n.push(s.n[i]); if (par.p.length === 1) par.n0 = s.n[i]; par.n1 = s.n[i]; } else par = null; });
    if (par) cik.push(par);
    for (const c of cik) { let L = 0; c.p = c.p.filter((q, i, a) => !i || Math.hypot(q[0] - a[i - 1][0], q[1] - a[i - 1][1]) > 0.05); c.p.forEach((q, i) => { if (i) L += Math.hypot(q[0] - c.p[i - 1][0], q[1] - c.p[i - 1][1]); }); if (c.p.length < 2 || L < 2) continue; son.push({ ad: s.ad, w: s.w, hs: s.hs, acik: s.acik ? 1 : 0, p: c.p, kapi: c.k, uc: [c.k[0] ? null : c.n0, c.k[1] ? null : c.n1], ds: new Set(c.n) }); }
  }
  // sınıra paralel giden sokağın dış duvarı da çarşının içinde kalsın: sınırı biraz genişlet, kapıları yeni sınıra taşı
  const kisalt = s => { const p = s.p.map(q => [...q]); for (const e of [0, 1]) if (s.kapi[e]) uzat(p, e, -0.3); return p; };
  const genis = birles([cokgen(dis.flat())], ...son.filter(s => !s.acik).map(s => [kisalt(s), s.w]).filter(([p]) => p.length > 1).map(([p, w]) => kalinlastir([p.flat()], w + 2.6, 'etOpenButt'))), enb = genis.map(q => q.map(k => [k.X / 100, k.Y / 100])).sort((a, b) => b.length - a.length)[0];
  dis.splice(0, dis.length, ...enb.filter((q, i) => { const o = enb[(i + enb.length - 1) % enb.length]; return Math.hypot(q[0] - o[0], q[1] - o[1]) > 0.08; }));
  for (const s of son) for (const e of [0, 1]) if (s.kapi[e]) { const a = e ? s.p.at(-1) : s.p[0], b = e ? s.p.at(-2) : s.p[1], L = Math.hypot(a[0] - b[0], a[1] - b[1]), ux = (a[0] - b[0]) / L, uz = (a[1] - b[1]) / L, a0 = [a[0] - ux * 0.05, a[1] - uz * 0.05]; if (!icte(dis, a[0] + ux * 0.1, a[1] + uz * 0.1)) continue; const t = kes(a0, [a0[0] + ux * 12, a0[1] + uz * 12]); if (t !== null) uzat(s.p, e, t * 12 - 0.05); }
  // iki ucu birbirine gelen sokak halkadır
  for (const s of son) if (s.p.length > 4 && Math.hypot(s.p[0][0] - s.p.at(-1)[0], s.p[0][1] - s.p.at(-1)[1]) < 6) { s.p[s.p.length - 1] = [...s.p[0]]; s.halka = 1; }
  for (const s of son) for (const e of [0, 1]) {
    if (s.halka) continue;
    if (s.kapi[e]) { uzat(s.p, e, 0.7); continue; }
    if (/^Kalpakçılar/.test(s.ad)) { const a = e ? s.p.at(-1) : s.p[0], b = e ? s.p.at(-2) : s.p[1], L = Math.hypot(a[0] - b[0], a[1] - b[1]), t = kes(a, [a[0] + (a[0] - b[0]) / L * 16, a[1] + (a[1] - b[1]) / L * 16]); if (t !== null) { uzat(s.p, e, t * 16 + 0.7); s.kapi[e] = 1; continue; } } // ana cadde iki uçta da kapıya çıkar
    const o = son.filter(q => q !== s && q.ds.has(s.uc[e])).sort((a, b) => b.w - a.w)[0]; if (o) { uzat(s.p, e, o.w / 2); continue; }
    // sınıra çok yakın biten sokak da kapıya çıkar
    const a = e ? s.p.at(-1) : s.p[0], b = e ? s.p.at(-2) : s.p[1], L = Math.hypot(a[0] - b[0], a[1] - b[1]), t = kes(a, [a[0] + (a[0] - b[0]) / L * 5, a[1] + (a[1] - b[1]) / L * 5]); if (t !== null) { uzat(s.p, e, t * 5 + 0.7); s.kapi[e] = 1; }
  }
  const D = [cokgen(dis.flat())], yol = birles(son.map(s => kalinlastir([s.p.flat()], s.w, 'etOpenButt')).flat()), acik = birles(son.filter(s => s.acik).map(s => kalinlastir([s.p.flat()], s.w, 'etOpenButt')).flat());
  const blok = sadelestir(genislet(genislet(cikar(D, yol), -0.35), 0.35)); // adım atılmayacak kadar ince kırıntılar kalkar
  const y2 = v => Math.round(v * 100) / 100;
  return { icteki, dis, D, alan: kesis(cikar(D, blok), D), dam: blok, veri: { dis: dis.flat().map(y2), sokak: son.map(s => ({ ad: s.ad, w: s.w, hs: s.hs, acik: s.acik, kapi: s.kapi, p: s.p.flat().map(y2) })), blok: halkaYaz(blok) } };
}
