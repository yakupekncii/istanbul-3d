// Yol, kaldırım ve ray alanlarını tek parça çokgenlere birleştirir, araziye oturacak üçgenlere böler.
// Böylece kavşaklar üst üste binen şeritler değil, gerçek bir yüzey olur.
import Clip from 'clipper-lib';
import earcut from 'earcut';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';

const S = 100; // cm
const { ctUnion, ctDifference, ctIntersection } = Clip.ClipType, NZ = Clip.PolyFillType.pftNonZero, SUB = Clip.PolyType.ptSubject, CLP = Clip.PolyType.ptClip;
const yol = p => { const l = []; for (let i = 0; i < p.length; i += 2) l.push({ X: Math.round(p[i] * S), Y: Math.round(p[i + 1] * S) }); return l; };
const isle = (tip, a, b = []) => { const c = new Clip.Clipper(), s = []; if (a.length) c.AddPaths(a, SUB, true); if (b.length) c.AddPaths(b, CLP, true); c.Execute(tip, s, NZ, NZ); return s; };
export const birles = (...l) => isle(ctUnion, l.flat());
export const cikar = (a, ...b) => isle(ctDifference, a, b.flat());
export const kesis = (a, b) => isle(ctIntersection, a, b);
export const cokgen = p => { const l = yol(p); if (Clip.Clipper.Area(l) < 0) l.reverse(); return l; };
export function kalinlastir(cizgiler, w, uc = 'etOpenRound') { const o = new Clip.ClipperOffset(2, 12); o.AddPaths(cizgiler.map(yol), Clip.JoinType.jtRound, Clip.EndType[uc]); const s = []; o.Execute(s, w / 2 * S); return s; }
export function genislet(a, d) { const o = new Clip.ClipperOffset(2, 12); o.AddPaths(a, Clip.JoinType.jtRound, Clip.EndType.etClosedPolygon); const s = []; o.Execute(s, d * S); return s; }
export const kirintisiz = (a, d) => genislet(genislet(a, -d), d);
export const sadelestir = a => Clip.Clipper.CleanPolygons(a, 7).filter(p => p.length > 2 && Math.abs(Clip.Clipper.Area(p)) > 0.25 * S * S);

const dik = (x0, z0, x1, z1) => [[{ X: x0, Y: z0 }, { X: x1, Y: z0 }, { X: x1, Y: z1 }, { X: x0, Y: z1 }]];
function karola(a, x0, z0, x1, z1, boy, cikti) { // alanı ikiye böle böle karolara dağıt
  if (!a.length) return;
  if (x1 - x0 <= boy && z1 - z0 <= boy) { cikti.push([x0, z0, a]); return; }
  if (x1 - x0 > boy) { const m = x0 + Math.ceil((x1 - x0) / boy / 2) * boy; karola(kesis(a, dik(x0, z0, m, z1)), x0, z0, m, z1, boy, cikti); karola(kesis(a, dik(m, z0, x1, z1)), m, z0, x1, z1, boy, cikti); }
  else { const m = z0 + Math.ceil((z1 - z0) / boy / 2) * boy; karola(kesis(a, dik(x0, z0, x1, m)), x0, z0, x1, m, boy, cikti); karola(kesis(a, dik(x0, m, x1, z1)), x0, m, x1, z1, boy, cikti); }
}
function ucgenle(a) { // delikli çokgenleri üçgenle
  const c = new Clip.Clipper(), t = new Clip.PolyTree(), son = []; c.AddPaths(a, SUB, true); c.Execute(ctUnion, t, NZ, NZ);
  for (const e of Clip.JS.PolyTreeToExPolygons(t)) {
    const d = [], h = []; for (const p of e.outer) d.push(p.X, p.Y); for (const q of e.holes) { h.push(d.length / 2); for (const p of q) d.push(p.X, p.Y); }
    const I = earcut(d, h); for (let i = 0; i < I.length; i += 3) son.push([I[i], I[i + 1], I[i + 2]].map(k => [d[k * 2], d[k * 2 + 1]]));
  }
  return son;
}
function dilimle(ucgenler, f, adim) { // üçgenleri f(p) = k*adim çizgilerinde böl
  const son = [];
  for (const u of ucgenler) {
    let kalan = u; const v = u.map(f), mn = Math.min(...v), mx = Math.max(...v);
    for (let k = Math.floor(mn / adim) + 1; k * adim < mx - 0.5; k++) {
      const s = k * adim, alt = [], ust = [];
      kalan.forEach((p, i) => { const q = kalan[(i + 1) % kalan.length], a = f(p) - s, b = f(q) - s; if (a <= 0) alt.push(p); if (a >= 0) ust.push(p); if (a * b < 0) { const t = a / (a - b), m = [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]; alt.push(m); ust.push(m); } });
      for (let i = 2; i < alt.length; i++) son.push([alt[0], alt[i - 1], alt[i]]); kalan = ust;
    }
    for (let i = 2; i < kalan.length; i++) son.push([kalan[0], kalan[i - 1], kalan[i]]);
  }
  return son;
}
// Çıktı: [{x, z, p: Uint16Array (cm, karoya göre), i: Uint32Array}]. Önce arazi hücrelerine bölünür, sonra üçgenlenir.
export function yuzeyYap(a, [x0, z0, x1, z1], adim = 8, boy = 256) {
  const X0 = Math.round(x0 * S), Z0 = Math.round(z0 * S), A = adim * S, hc = [], kar = new Map(), N = v => Math.ceil(v / boy) * boy * S;
  karola(kesis(a, dik(X0, Z0, Math.round(x1 * S), Math.round(z1 * S))), X0, Z0, X0 + N(x1 - x0), Z0 + N(z1 - z0), A, hc);
  for (const [hx, hz, b] of hc) {
    const u = dilimle(ucgenle(b).map(t => t.map(([x, z]) => [x - hx, z - hz])), p => p[0] + p[1], A);
    const kx = Math.floor((hx - X0) / (boy * S)), kz = Math.floor((hz - Z0) / (boy * S)), k = kx * 1000 + kz, ox = hx - X0 - kx * boy * S, oz = hz - Z0 - kz * boy * S;
    let t = kar.get(k); if (!t) kar.set(k, t = { x: X0 / S + kx * boy, z: Z0 / S + kz * boy, m: new Map(), P: [], I: [] });
    const no = q => { const x = Math.round(q[0]) + ox, z = Math.round(q[1]) + oz, k = x * 70000 + z; let n = t.m.get(k); if (n === undefined) { t.m.set(k, n = t.P.length / 2); t.P.push(x, z); } return n; }, P = t.P;
    for (const v of u) { const [a, b, c] = v.map(no); if (a === b || b === c || a === c) continue; const f = (P[b * 2] - P[a * 2]) * (P[c * 2 + 1] - P[a * 2 + 1]) - (P[b * 2 + 1] - P[a * 2 + 1]) * (P[c * 2] - P[a * 2]); if (Math.abs(f) < 60) continue; f > 0 ? t.I.push(a, c, b) : t.I.push(a, b, c); } // üst yüz yukarı baksın
  }
  return [...kar.values()].filter(t => t.I.length).map(t => ({ x: t.x, z: t.z, p: Uint16Array.from(t.P), i: Uint32Array.from(t.I) }));
}
export const halkaYaz = a => a.map(p => p.flatMap(q => [q.X, q.Y]));

// Katmanları aynı anda, ayrı iş parçacıklarında üçgenle
export const yuzeyleriYap = l => Promise.all(Object.entries(l).map(([ad, v]) => new Promise((tamam, hata) => { const w = new Worker(new URL(import.meta.url), { workerData: { yuzey: v } }); w.once('message', m => tamam([ad, m])); w.once('error', hata); }))).then(Object.fromEntries);
if (!isMainThread && workerData?.yuzey) parentPort.postMessage(yuzeyYap(...workerData.yuzey));
