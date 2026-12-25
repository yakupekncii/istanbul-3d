// T1 ve T5'in alçak tabanlı tramvayı: kırmızı çerçeveli eğik ön cam, siyah cam kuşağı, açık gri gövde. Ölçüler İstanbul'daki araçların fotoğraflarına göre.
import * as THREE from 'three/webgpu';
import { vec3, float } from 'three/tsl';
import { Kalip } from '../dunya/yigin.js';
import { gece } from '../dunya/ortak.js';
import { camMat } from './arac-model.js';

const dogru = l => z => { if (z <= l[0][0]) return l[0][1]; for (let i = 1; i < l.length; i++) if (z <= l[i][0]) return l[i - 1][1] + (l[i][1] - l[i - 1][1]) * (z - l[i - 1][0]) / (l[i][0] - l[i - 1][0]); return l.at(-1)[1]; };
export const MODUL = 6.35; // bir modülün hattaki boyu
const GRI = 0xc3c7c9, DAM = 0xdededb, KIR = 0xa30912, SIYAH = 0x0a0b0d, A = 0.83, UC = 3.15, BURUN = 0.45, ARKA = -3.1;
const ice = dogru([[0.28, 0.07], [0.5, 0.02], [0.95, 0], [1.6, 0.005], [2.7, 0.06], [2.95, 0.13], [3.15, 0.27], [3.32, 0.5], [3.45, 0.85]]), gen = y => 1.325 - ice(y);
const geri = dogru([[0.28, 0.3], [0.45, 0.1], [0.62, 0.02], [0.82, 0], [1.05, 0.08], [1.4, 0.27], [2.0, 0.62], [2.6, 1.0], [2.95, 1.27], [3.2, 1.55], [3.36, 1.85], [3.45, 2.15]]);
const camX = dogru([[0.78, 0], [0.84, 0.24], [0.95, 0.44], [1.1, 0.6], [1.3, 0.73], [1.6, 0.86], [2.2, 0.99], [2.8, 1.02], [3.1, 0.95], [3.3, 0.76], [3.45, 0.42]]), kirT = dogru([[0.28, 1.22], [0.75, 1.3], [0.95, 1.24], [1.12, 1.06], [1.35, 0.8], [1.5, 0]]);
const te = y => Math.asin(Math.min(1, (camX(y) / gen(y)) ** (1 / A))), tr = y => Math.min(1.5, Math.max(te(y) + 0.17, kirT(y)));
const burun = (t, y) => { const s = Math.max(0, Math.sin(t)), c = Math.max(0, Math.cos(t)); return [gen(y) * s ** A, y, BURUN + (UC - geri(y) - BURUN) * c ** A]; };
const V = THREE.Vector3, fark = (f, a, b) => { const p = f(...a), q = f(...b); return new V(q[0] - p[0], q[1] - p[1], q[2] - p[2]); };
const burunN = (t, y) => { const T = Math.min(1.55, Math.max(0.03, t)), Y = Math.min(3.44, Math.max(0.29, y)), n = fark(burun, [T - 0.02, Y], [T + 0.02, Y]).cross(fark(burun, [T, Y - 0.03], [T, Y + 0.03])).normalize(); if (n.z < -0.2 || n.x < -0.3) n.negate(); if (t < 0.03) { n.x = 0; n.normalize(); } return n.toArray(); };
const yanN = y => { const e = (ice(Math.min(3.45, y + 0.04)) - ice(Math.max(0.28, y - 0.04))) / 0.08, L = Math.hypot(1, e); return [1 / L, e / L, 0]; };

// Yüz ekler; dönüş yönünü verilen normale göre düzeltir. sag: x'i çevrilmiş ikizi
function dort(k, q, n, renk, tur, U = null) {
  for (const s of [1, -1]) {
    const Q = q.map(v => [v[0] * s, v[1], v[2]]), N = n.map(v => [v[0] * s, v[1], v[2]]), g = new V(...Q[1]).sub(new V(...Q[0])).cross(new V(...Q[2]).sub(new V(...Q[0]))), h = new V(...Q[2]).sub(new V(...Q[0])).cross(new V(...Q[3]).sub(new V(...Q[0]))), d = g.add(h).dot(new V(...N[0])) < 0, o = k.p.length / 3, c = new THREE.Color(renk);
    Q.forEach((v, i) => { k.p.push(...v); k.n.push(...N[i]); k.r.push(c.r, c.g, c.b, tur); k.u.push(...(U ? [s > 0 ? U[i][0] : 1 - U[i][0], U[i][1]] : [3, 3])); }); if (d) k.i.push(o, o + 2, o + 1, o, o + 3, o + 2); else k.i.push(o, o + 1, o + 2, o, o + 2, o + 3); if (U?.tek) break;
  }
}
const cubuk = (k, a, b, r, renk, tur) => { const d = new V(...b).sub(new V(...a)), g = new THREE.CylinderGeometry(r, r, d.length(), 7).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new V(0, 1, 0), d.normalize())); k.ekle(g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2), renk, tur); };

// tip: 'on' | 'kapi' | 'boji'. isik: farlar yanar. satir: güzergâh yazısı [u0, v0, u1, v1]
export function modul(tip, { isik = true, satir = null } = {}) {
  const k = new Kalip(), cam = new Kalip(), on = tip === 'on', zu = on ? BURUN : -ARKA, kapi = on ? [[-2.3, -1.0]] : tip === 'kapi' ? [[-2.35, -1.05], [1.05, 2.35]] : [], cams = on ? [[-3.0, -2.42], [-0.88, 0.02]] : tip === 'kapi' ? [[-3.0, -2.45], [-0.95, 0.95], [2.45, 3.0]] : [[-2.98, -1.05], [-0.97, 0.97], [1.05, 2.98]];
  const Y = [0.28, 0.34, 0.5, 0.72, 0.95, 1.03, 1.5, 2.0, 2.46, 2.52, 2.7, 2.83, 2.95, 3.05, 3.15, 3.24, 3.32, 3.39, 3.45], Zs = new Set([ARKA, zu]); for (const c of [...cams, ...kapi]) { Zs.add(c[0]); Zs.add(c[1]); } for (const c of kapi) for (const v of [c[0] + 0.05, (c[0] + c[1]) / 2 - 0.03, (c[0] + c[1]) / 2 + 0.03, c[1] - 0.05]) Zs.add(v); const Z = [...Zs].sort((a, b) => a - b), ic = (l, z) => z > l[0] && z < l[1];
  for (let i = 0; i + 1 < Z.length; i++) for (let j = 0; j + 1 < Y.length; j++) {
    const z = (Z[i] + Z[i + 1]) / 2, y = (Y[j] + Y[j + 1]) / 2, q = [[gen(Y[j]), Y[j], Z[i]], [gen(Y[j]), Y[j], Z[i + 1]], [gen(Y[j + 1]), Y[j + 1], Z[i + 1]], [gen(Y[j + 1]), Y[j + 1], Z[i]]], n = [yanN(Y[j]), yanN(Y[j]), yanN(Y[j + 1]), yanN(Y[j + 1])], K = kapi.find(c => ic(c, z)); let hk = k, m;
    if (K && y > 0.34 && y < 2.52) { const kenar = z < K[0] + 0.05 || z > K[1] - 0.05 || Math.abs(z - (K[0] + K[1]) / 2) < 0.03; if (kenar) m = [SIYAH, 1]; else if (y < 0.95) m = [KIR, 0]; else { hk = cam; m = [0xffffff, 2]; } }
    else if (y < 0.34) m = [0x1b1d1f, 1]; else if (y < 0.95) m = [GRI, 0]; else if (y < 2.7) { if (y > 1.03 && y < 2.46 && cams.some(c => ic(c, z))) { hk = cam; m = [0xffffff, 2]; } else m = [SIYAH, 2]; } else m = [DAM, 0];
    dort(hk, q, n, ...m);
  }
  const ust = (z0, z1, w0, w1) => dort(k, [[0, 3.47, z0], [w0, 3.45, z0], [w1, 3.45, z1], [0, 3.47, z1]], Array(4).fill([0, 1, 0]), DAM, 0); ust(ARKA, zu, gen(3.45), gen(3.45));
  // körük ve boş geçit ağzı
  for (const z of on ? [ARKA] : [ARKA, -ARKA]) { const s = Math.sign(z); for (const x of [-1, 1]) k.kutu(0.5, 2.75, 0.06, x * 1.03, 1.75, z - s * 0.03, 0x17191b, 1).kutu(0.07, 2.65, 0.2, x * 1.14, 1.7, z + s * 0.09, 0x141517, 1).kutu(0.03, 2.65, 0.05, x * 1.19, 1.7, z + s * 0.05, 0x242629, 1); k.kutu(2.3, 0.6, 0.06, 0, 2.95, z - s * 0.03, 0x17191b, 1).kutu(2.2, 0.08, 0.2, 0, 3.05, z + s * 0.09, 0x141517, 1).kutu(2.2, 0.1, 0.2, 0, 0.36, z + s * 0.09, 0x141517, 1); }
  // içerisi (gece aydınlık: işaret 4)
  const icerde = [[k.p.length / 3, 0]], bitir = () => { const n = k.p.length / 3; k.k = new Float32Array(n); for (const [a, b] of icerde) k.k.fill(4, a, b); return { geo: k.geo(), cam: cam.geo() }; };
  const zo = (ARKA + (on ? 0.9 : -ARKA)) / 2, zb = (on ? 0.9 : -ARKA) - ARKA; k.kutu(2.4, 0.05, zb, 0, 0.36, zo, 0x4b4f54, 1).kutu(2.2, 0.03, zb, 0, 2.72, zo, 0xe6e5e0, 1); for (const s of [-1, 1]) { k.kutu(0.14, 0.02, zb - 0.3, s * 0.55, 2.69, zo, 0xfff3d8, 5); k.ekle(new THREE.CylinderGeometry(0.016, 0.016, zb - 0.3, 6).rotateX(Math.PI / 2).translate(s * 0.5, 2.2, zo), 0xd8a312, 1); }
  for (let z = ARKA + 0.45; z < (on ? 0.0 : 2.8); z += 0.8) { if (kapi.some(c => z > c[0] - 0.35 && z < c[1] + 0.35)) continue; for (const x of [-0.98, -0.54, 0.54, 0.98]) k.kutu(0.4, 0.08, 0.42, x, 0.84, z, 0x28405f, 1).kutu(0.4, 0.62, 0.07, x, 1.16, z - 0.2, 0x2d4a70, 1, -0.1).kutu(0.3, 0.42, 0.3, x, 0.6, z, 0x55595d, 1); }
  for (const c of kapi) for (const s of [-1, 1]) for (const z of [c[0] - 0.05, c[1] + 0.05]) k.sil(0.018, 0.018, 2.3, s * 0.72, 1.53, z, 0xd8a312, 1, 7);
  icerde[0][1] = k.p.length / 3;
  // alt takım, teker, çatı donanımı, gövde ek çizgileri
  k.kutu(2.2, 0.16, zu - ARKA - 0.1, 0, 0.28, (zu + ARKA) / 2, 0x121314, 1); if (tip !== 'kapi') for (const z of [-0.9, 0.9]) for (const s of [-1, 1]) k.sil(0.3, 0.3, 0.11, s * 0.72, 0.3, z - (on ? 0.4 : 0), 0x4a4845, 3, 20, 0, Math.PI / 2);
  const cz = on ? -1.4 : 0, cb = on ? 2.9 : tip === 'boji' ? 2.2 : 4.6; k.kutu(1.5, 0.24, cb, 0, 3.56, cz, 0xcfd0ce, 1).kutu(1.2, 0.02, cb - 0.4, 0, 3.69, cz, 0x8d9092, 1); for (let i = 0; i < 5; i++) for (const s of [-1, 1]) k.kutu(0.01, 0.13, cb / 5 - 0.12, s * 0.755, 3.56, cz - cb / 2 + (i + 0.5) * cb / 5, 0x54585a, 1);
  for (const z of tip === 'boji' ? [-1.0, 1.0] : [on ? -0.95 : 0]) for (const s of [-1, 1]) k.kutu(0.004, 0.58, 0.014, s * 1.322, 0.64, z, 0x6d7072, 1);
  for (const s of [-1, 1]) for (const c of kapi) k.kutu(0.012, 0.05, 0.05, s * 1.322, 1.3, c[1] + 0.03, 0xe0b01c, 1);
  if (!on) return bitir();

  // ---------------- Burun ----------------
  const YB = []; for (let y = 0.28; y < 3.44; y += 0.09) YB.push(+y.toFixed(3)); for (const y of [0.34, 0.95, 2.52, 2.7, 1.16, 3.06, 3.45]) YB.push(y); YB.sort((a, b) => a - b); const YY = YB.filter((y, i) => !i || y - YB[i - 1] > 0.012), NA = 9, NB = 4, NC = 6;
  const T = (i, y) => { const a = te(y), b = tr(y); return i <= NA ? a * i / NA : i <= NA + NB ? a + (b - a) * (i - NA) / NB : b + (Math.PI / 2 - b) * (i - NA - NB) / NC; };
  for (let j = 0; j + 1 < YY.length; j++) for (let i = 0; i < NA + NB + NC; i++) {
    const y0 = YY[j], y1 = YY[j + 1], y = (y0 + y1) / 2, u = [[T(i, y0), y0], [T(i + 1, y0), y0], [T(i + 1, y1), y1], [T(i, y1), y1]]; let hk = k, m;
    if (i < NA) { if (y > 1.16 && y < 3.06) { hk = cam; m = [0xffffff, 2]; } else m = [SIYAH, 2]; } else if (i < NA + NB) m = y < 0.34 ? [0x1b1d1f, 1] : [KIR, 0]; else if (y < 0.34) m = [0x1b1d1f, 1]; else if (y < 0.95) m = [GRI, 0]; else if (y < 2.7) { if (y > 1.03 && y < 2.52 && i > NA + NB) { hk = cam; m = [0xffffff, 2]; } else m = [SIYAH, 2]; } else m = [DAM, 0];
    const p = u.map(v => burun(...v)); if (Math.hypot(p[1][0] - p[0][0], p[1][2] - p[0][2]) + Math.hypot(p[2][0] - p[3][0], p[2][2] - p[3][2]) < 1e-4) continue; dort(hk, p, u.map(v => burunN(...v)), ...m);
  }
  for (let i = 0; i < 16; i++) { const a = burun(i / 16 * Math.PI / 2, 3.45), b = burun((i + 1) / 16 * Math.PI / 2, 3.45); dort(k, [[0, 3.47, a[2]], a, b, [0, 3.47, b[2]]], Array(4).fill([0, 1, 0]), DAM, 0); }
  const it = (t, y, d) => { const p = burun(t, y), n = burunN(t, y); return p.map((v, i) => v + n[i] * d); }, yama = (t0, t1, ya, yb, renk, tur, d = 0.01, uv = null) => { const N = 8; for (let i = 0; i < N; i++) { const q = [[i, 0], [i + 1, 0], [i + 1, 1], [i, 1]].map(([a, b]) => { const f = a / N, t = t0 + (t1 - t0) * f; return [t, b ? yb(f) : ya(f), f, b]; }), U = uv && q.map(v => [uv[0] + (uv[2] - uv[0]) * (0.5 + v[2] / 2), v[3] ? uv[3] : uv[1]]); if (U) { for (const s of [1, -1]) { const u2 = q.map(v => [uv[0] + (uv[2] - uv[0]) * (0.5 + s * v[2] / 2), v[3] ? uv[3] : uv[1]]); u2.tek = true; dort(k, q.map(v => { const p = it(v[0], v[1], d); return [p[0] * s, p[1], p[2]]; }), q.map(v => { const n = burunN(v[0], v[1]); return [n[0] * s, n[1], n[2]]; }), renk, tur, u2); } } else dort(k, q.map(v => it(v[0], v[1], d)), q.map(v => burunN(v[0], v[1])), renk, tur); } };
  const s = v => () => v; yama(0.42, 1.12, f => 0.68 + f * 0.05, f => 0.75 + f * 0.07, 0x0d0e10, 1, 0.012); yama(0, 0.5, s(0.42), s(0.47), 0x0d0e10, 1, 0.01);
  const lens = (t, y, r, renk, tur) => { const p = it(t, y, 0.006), n = burunN(t, y); for (const e of [1, -1]) { const Q = new THREE.Quaternion().setFromUnitVectors(new V(0, 1, 0), new V(n[0] * e, n[1], n[2])); k.ekle(new THREE.CylinderGeometry(r * 1.3, r * 1.3, 0.03, 18).applyQuaternion(Q).translate(p[0] * e, p[1], p[2]), 0x16181a, 1); k.ekle(new THREE.SphereGeometry(r, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.45, 1).applyQuaternion(Q).translate(p[0] * e + n[0] * e * 0.014, p[1] + n[1] * 0.014, p[2] + n[2] * 0.014), renk, tur); } };
  if (isik) { lens(0.72, 0.93, 0.08, 0xe6ecef, 5); lens(0.9, 0.98, 0.068, 0xe6ecef, 5); lens(1.03, 1.03, 0.036, 0xd9760c, 1); lens(0.62, 0.54, 0.036, 0xe6ecef, 5); } else { lens(0.72, 0.93, 0.066, 0xcdd4d8, 1); lens(0.9, 0.98, 0.058, 0x9a0d0a, 6); lens(1.03, 1.03, 0.036, 0xd9760c, 1); lens(0.62, 0.54, 0.036, 0x9a0d0a, 6); }
  if (satir) { yama(0, 0.62, s(2.76), s(2.99), 0x050505, 1, 0.012); yama(0, 0.56, s(2.785), s(2.965), 0xffffff, 4, 0.018, satir); }
  for (const e of [1, -1]) { const a = it(0.05, 1.2, 0.03), b = it(0.42, 1.95, 0.03), c = it(0.3, 1.45, 0.035), d = it(0.52, 2.25, 0.035); if (e > 0) { cubuk(k, a, b, 0.014, 0x08090a, 1); cubuk(k, c, d, 0.017, 0x08090a, 1); } }
  // sürücü, koltuk, gösterge
  icerde.push([k.p.length / 3, 0]);
  k.kutu(1.7, 0.75, 0.5, 0, 0.78, BURUN + 1.35, 0x1b1d20, 1).kutu(1.9, 1.9, 0.05, 0, 1.4, BURUN - 0.2, 0x3a3e43, 1).kutu(0.5, 0.1, 0.5, 0, 0.95, BURUN + 0.45, 0x1c1e22, 1).kutu(0.48, 0.75, 0.1, 0, 1.35, BURUN + 0.2, 0x1c1e22, 1);
  k.ekle(new THREE.CapsuleGeometry(0.19, 0.36, 3, 10).scale(1.05, 1, 0.72).translate(0, 1.3, BURUN + 0.42), 0x33435c, 1).ekle(new THREE.SphereGeometry(0.105, 12, 9).scale(0.92, 1.2, 1).translate(0, 1.77, BURUN + 0.46), 0xb98a6c, 1).ekle(new THREE.SphereGeometry(0.112, 12, 6, 0, Math.PI * 2, 0, 1.5).rotateX(-0.35).translate(0, 1.805, BURUN + 0.44), 0x1d1613, 1);
  icerde[1][1] = k.p.length / 3; k.kutu(0.3, 0.16, 0.5, 0, 0.44, UC - 0.2, 0x111213, 1);
  return bitir();
}
export const tramCam = () => { const m = camMat(); m.opacityNode = float(0.8).sub(gece.mul(0.5)); m.emissiveNode = vec3(1, 0.86, 0.62).mul(gece).mul(0.012); return m; };
// Tek kollu pantograf ve üstündeki yay başlık
export function pantograf() {
  const k = new Kalip(), R = 0x3b3f42, KR = 0x7a1d18; k.kutu(1.1, 0.06, 0.08, 0, 3.78, -0.75, R, 3).kutu(1.1, 0.06, 0.08, 0, 3.78, 0.45, R, 3); for (const s of [-1, 1]) { k.kutu(0.06, 0.06, 1.3, s * 0.5, 3.78, -0.15, R, 3); for (const z of [-0.7, 0.4]) k.sil(0.06, 0.045, 0.16, s * 0.5, 3.7, z, 0x7a3b22, 1, 8); cubuk(k, [s * 0.42, 3.82, -0.7], [s * 0.26, 4.72, 0.55], 0.028, KR, 3); cubuk(k, [s * 0.26, 4.72, 0.55], [s * 0.36, 5.6, -0.5], 0.02, R, 3); }
  cubuk(k, [-0.3, 4.72, 0.55], [0.3, 4.72, 0.55], 0.024, R, 3); cubuk(k, [0, 3.86, -0.45], [0, 4.68, 0.62], 0.014, R, 3); for (const z of [-0.62, -0.38]) { k.kutu(1.1, 0.035, 0.05, 0, 5.655, z, 0x1d1f21, 3); for (const s of [-1, 1]) cubuk(k, [s * 0.55, 5.655, z], [s * 0.86, 5.45, z], 0.017, 0x1d1f21, 3); } k.kutu(0.05, 0.04, 0.3, 0.36, 5.62, -0.5, R, 3).kutu(0.05, 0.04, 0.3, -0.36, 5.62, -0.5, R, 3); return k;
}
