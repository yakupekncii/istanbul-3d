// Fotoğraflarına bakılarak elle kurulan binalar. Haritadaki adı eşleşen bina buradan çizilir.
import * as THREE from 'three/webgpu';
import { texture } from 'three/tsl';
import { Kalip, parcaMat, Yigin } from './yigin.js';
import { gece } from './ortak.js';

const OZEL = [[/^İstanbul Ticaret Üniversitesi/, ticaret]];
export function ozelBina(h, b) { const o = b.ad && OZEL.find(([d]) => d.test(b.ad)); return o ? o[1](h, b) : null; }

// Köşeye oturan dik dörtgen çerçeve: merkez, yarı en, yarı boy, açı
function cerceve(b) { const p = b.p, dx = p[2] - p[0], dz = p[3] - p[1], a = Math.atan2(-dz, dx); let mx = 0, mz = 0; for (let i = 0; i < p.length; i += 2) { mx += p[i] * 2 / p.length; mz += p[i + 1] * 2 / p.length; } let U = 0, V = 0; const C = Math.cos(a), S = Math.sin(a); for (let i = 0; i < p.length; i += 2) { const X = p[i] - mx, Z = p[i + 1] - mz; U = Math.max(U, Math.abs(X * C - Z * S)); V = Math.max(V, Math.abs(X * S + Z * C)); } return { mx, mz, U, V, a }; }

function harfDoku(s, w = 2048, hh = 128) { const c = document.createElement('canvas'); c.width = w; c.height = hh; const x = c.getContext('2d'); x.fillStyle = '#efece2'; x.fillRect(0, 0, w, hh); x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `700 ${hh * 0.72}px "Archivo Variable", Arial`; x.fillStyle = 'rgba(60,45,10,.45)'; x.fillText(s, w / 2 + 3, hh * 0.54 + 3, w - 60); x.fillStyle = '#b08a24'; x.fillText(s, w / 2, hh * 0.54, w - 60); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16; return t; }

// İstanbul Ticaret Üniversitesi: geri çekilmiş iki alt kat, üstte öne taşan krem dikmeli kütle, bakır çatı katı, saçakta altın harfler
function ticaret(h, b) {
  const { mx, mz, U, V, a } = cerceve(b), k = new Kalip(), KR = 0xe9e3d0, KO = 0xd5cdb8, g = new THREE.Group(); let y0 = Infinity; for (let i = 0; i < b.p.length; i += 2) y0 = Math.min(y0, h.zemin(b.p[i], b.p[i + 1])); b.h = 19;
  const A = 7.4, B = 15.6, T = 1.9; k.kutu(U * 2 - 3, A, V * 2 - 3, 0, A / 2, 0, KO, 1).kutu(U * 2 + 0.6, 0.5, V * 2 + 0.6, 0, 0.1, 0, 0xbdb7a8, 1);
  k.kutu((U + T) * 2 - 0.9, B - A, (V + T) * 2 - 0.9, 0, (A + B) / 2, 0, 0x8d8877, 1).kutu((U + T) * 2, 0.55, (V + T) * 2, 0, A, 0, KR, 1).kutu((U + T) * 2 + 0.1, 1.7, (V + T) * 2 + 0.1, 0, B + 0.6, 0, 0xefece2, 1).kutu((U + T) * 2 - 0.8, 0.1, (V + T) * 2 - 0.8, 0, B + 1.42, 0, 0x77736a, 1);
  const cam = (w, hh, x, y, z, r) => k.ekle(new THREE.PlaneGeometry(w, hh).rotateY(r).translate(x, y, z), 0xffffff, 2);
  for (const [en, der, r] of [[U, V, 0], [U, V, Math.PI], [V, U, Math.PI / 2], [V, U, -Math.PI / 2]]) {
    const C = Math.cos(r), S = Math.sin(r), yer = (u, d) => [u * C + d * S, -u * S + d * C], kut = (w, hh, d, u, y, o, renk) => { const [x, z] = yer(u, o); k.kutu(w, hh, d, x, y, z, renk, 1, 0, r); };
    const E = en + T, D = der + T, n = Math.round(E * 2 / 1.35), ad = E * 2 / n; for (let i = 0; i <= n; i++) { kut(0.26, B - A - 0.2, 0.62, -E + i * ad, (A + B) / 2, D - 0.18, KR); if (i < n) for (const y of [A + 1.05, A + 5.05]) { const [x, z] = yer(-E + (i + 0.5) * ad, D - 0.43); cam(ad - 0.3, 2.7, x, y + 1.3, z, r); } }
    for (const y of [A + 0.65, A + 4.35, B - 0.35]) kut(E * 2, 0.7, 0.3, 0, y, D - 0.36, KR);
    const m = Math.round(en * 2 / 4.2), am = (en * 2 - 1) / m; for (let i = 0; i <= m; i++) kut(0.6, A, 0.75, -en + 0.5 + i * am, A / 2, der - 0.3, KR); for (let i = 0; i < m; i++) for (const [y, hh] of [[1.75, 2.9], [5.35, 2]]) { const [x, z] = yer(-en + 0.5 + (i + 0.5) * am, der - 1.46); cam(am - 0.7, hh, x, y, z, r); for (const s of [-0.25, 0.25]) kut(0.07, hh, 0.08, -en + 0.5 + (i + 0.5 + s) * am, y, der - 1.44, 0x3c4043); } kut(en * 2 - 2.6, 0.45, 0.5, 0, 3.7, der - 1.3, KR);
    // bakır eğik çatı katı
    const ck = [[-(E - 3), 0, D - 3], [E - 3, 0, D - 3], [E - 6, 2.7, D - 6], [-(E - 6), 2.7, D - 6]], p = new THREE.BufferGeometry(), P = ck.flatMap(([u, y, d]) => { const [x, z] = yer(u, d); return [x, B + 1.4 + y, z]; }); p.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); p.setIndex([0, 1, 2, 0, 2, 3]); p.computeVertexNormals(); k.ekle(p, 0x8a5136, 3); for (let i = 1; i < 26; i++) { const u = -(E - 3) + (E - 3) * 2 * i / 26, q = new THREE.BoxGeometry(0.07, 3.95, 0.1).rotateX(-0.84).translate(u * (1 - 1.5 / (E - 3)), B + 1.4 + 1.38, D - 4.46).rotateY(r); k.ekle(q, 0x74412b, 3); }
  }
  k.kutu((U + T - 6) * 2, 0.15, (V + T - 6) * 2, 0, B + 4.1, 0, 0x8a5136, 3).kutu(9, 2.4, 6, 0, B + 5.2, 0, 0x7b4a35, 3); for (const i of [0, 1, 2]) k.kutu(9 - i * 0.7, 0.16, 1.2, 0, 0.35 + i * 0.16, V + 1.9 - i * 0.35, 0xcfc8b8, 1); k.sil(0.07, 0.04, 9, -U + 1, B + 5.5, V - 1, 0xdddddd, 3).kutu(2.2, 1.45, 0.03, -U + 2.2, B + 9.1, V - 1, 0xc8102e, 1);
  const y = new Yigin(k.geo(), parcaMat({ cift: true }), 1, true); y.koy(mx, y0, mz, a, 1, 1, 1, 1, 1, 1, 3); y.bitir(); y.m.frustumCulled = false; g.add(y.m);
  const t = harfDoku('T.C. İSTANBUL TİCARET ÜNİVERSİTESİ'), m = new THREE.MeshStandardNodeMaterial({ roughness: 0.6 }); m.colorNode = texture(t).rgb; m.emissiveNode = texture(t).rgb.mul(gece).mul(0.9);
  const ha = new THREE.Group(); ha.position.set(mx, y0, mz); ha.rotation.y = a; for (const [en, der, r] of [[U, V, 0], [U, V, Math.PI], [V, U, Math.PI / 2], [V, U, -Math.PI / 2]]) { const w = Math.min((en + T) * 2 - 1, 24), q = new THREE.Mesh(new THREE.PlaneGeometry(w, w / 16), m); q.position.set(Math.sin(r) * (der + T + 0.09), B + 0.62, Math.cos(r) * (der + T + 0.09)); q.rotation.y = r; ha.add(q); } g.add(ha); return g;
}
