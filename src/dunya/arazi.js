// Tepeler, kıyı duvarı ve ağaçlar.
import { dosemeRengi } from './yollar.js';
import * as THREE from 'three/webgpu';
import { texture, positionWorld, normalWorld, mix, vec3, smoothstep, Discard, Fn, float, normalViewGeometry } from 'three/tsl';
import { kiyiD, yesilD, yatayNormal, sokakIsigi } from './ortak.js';
import { rast } from './dokular.js';

export function araziKur(h, dk) {
  const grup = new THREE.Group(), { a, w, h: n } = h.arazi;
  const p = new Float32Array(w * n * 3);
  for (let j = 0; j < n; j++) for (let i = 0; i < w; i++) { const o = j * w + i; p[o * 3] = h.x0 + i * a; p[o * 3 + 1] = h.yuk[o]; p[o * 3 + 2] = h.z0 + j * a; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  const mat = new THREE.MeshStandardNodeMaterial();
  const uv = positionWorld.xz;
  const [tas, tasY] = dosemeRengi(dk, 'meydan', 2.4, [0.2, 0.19, 0.172]), cim = texture(dk.cimen.renk, uv.div(3)), cim2 = texture(dk.cimen.renk, uv.div(37));
  const ye = smoothstep(0.35, 0.6, yesilD().add(cim.g.sub(0.2).mul(0.5)));
  const lek = texture(dk.asfalt.normal, uv.div(61)).b;
  const renk = mix(tas, cim.rgb.mul(cim2.rgb.mul(2.2).add(0.6)), ye);
  mat.colorNode = Fn(() => { Discard(kiyiD().lessThan(0)); return renk; })(); mat.emissiveNode = sokakIsigi(renk);
  mat.roughnessNode = mix(tasY.b.mul(0.6).add(0.36), float(0.95), ye);
  mat.normalNode = yatayNormal(mix(tasY, texture(dk.cimen.normal, uv.div(3)), ye), 1.1, normalWorld);
  // 400 m'lik parçalara böl: görünmeyen parça çizilmez
  const PR = 50, nor = normalHesap(h);
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  const delik = new Set(h.delik);
  for (let J = 0; J < n - 1; J += PR) for (let I = 0; I < w - 1; I += PR) {
    const idx = [], pp = [], nn = [], W = Math.min(PR, w - 1 - I) + 1, N = Math.min(PR, n - 1 - J) + 1;
    for (let j = 0; j < N; j++) for (let i = 0; i < W; i++) { const o = ((J + j) * w + I + i) * 3; pp.push(p[o], p[o + 1], p[o + 2]); nn.push(nor[o], nor[o + 1], nor[o + 2]); }
    for (let j = 0; j < N - 1; j++) for (let i = 0; i < W - 1; i++) {
      if (h.kiyiya(h.x0 + (I + i + 0.5) * a, h.z0 + (J + j + 0.5) * a) < -12 || delik.has((J + j) * (w - 1) + I + i)) continue;
      const o = j * W + i; idx.push(o, o + W, o + 1, o + 1, o + W, o + W + 1);
    }
    if (!idx.length) continue;
    const c = new THREE.BufferGeometry(); c.setAttribute('position', new THREE.Float32BufferAttribute(pp, 3)); c.setAttribute('normal', new THREE.Float32BufferAttribute(nn, 3)); c.setIndex(idx);
    const m = new THREE.Mesh(c, mat); m.receiveShadow = true; grup.add(m);
  }
  for (const t of h.karolar('arazi')) { const pp = [], nn = []; for (let i = 0; i < t.p.length; i += 2) { const x = t.x + t.p[i] / 100, z = t.z + t.p[i + 1] / 100; pp.push(x, h.zemin(x, z), z); nn.push(0, 1, 0); } const c = new THREE.BufferGeometry(); c.setAttribute('position', new THREE.Float32BufferAttribute(pp, 3)); c.setAttribute('normal', new THREE.Float32BufferAttribute(nn, 3)); c.setIndex(new THREE.BufferAttribute(t.i, 1)); const m = new THREE.Mesh(c, mat); m.receiveShadow = true; grup.add(m); }
  grup.add(rihtimKur(h, dk));
  return grup;
}

function normalHesap(h) {
  const { a, w, h: n } = h.arazi, H = h.yuk, o = new Float32Array(w * n * 3);
  for (let j = 0; j < n; j++) for (let i = 0; i < w; i++) {
    const x = (H[j * w + Math.max(0, i - 1)] - H[j * w + Math.min(w - 1, i + 1)]) / (2 * a), z = (H[Math.max(0, j - 1) * w + i] - H[Math.min(n - 1, j + 1) * w + i]) / (2 * a), L = Math.hypot(x, 1, z), k = (j * w + i) * 3;
    o[k] = x / L; o[k + 1] = 1 / L; o[k + 2] = z / L;
  }
  return o;
}

// Rıhtım: denize inen taş duvar ve üstündeki kenar taşı
function rihtimKur(h, dk) {
  const p = [], n = [], uv = [], idx = [], ust = h.rihtim;
  const dort = (a, b, c, d, N, u0, u1, v0, v1) => { const o = p.length / 3; p.push(...a, ...b, ...c, ...d); for (let i = 0; i < 4; i++) n.push(...N); uv.push(u0, v0, u1, v0, u1, v1, u0, v1); idx.push(o, o + 1, o + 2, o, o + 2, o + 3); };
  for (const k of h.kiyilar) for (let i = 2, L = 0; i < k.length; i += 2) {
    const ax = k[i - 2], az = k[i - 1], bx = k[i], bz = k[i + 1], l = Math.hypot(bx - ax, bz - az); if (l < 0.05) continue;
    const kx = (bz - az) / l, kz = -(bx - ax) / l, G = 0.9, u = L / 4; L += l; // k: kara yönü
    dort([bx, -3, bz], [ax, -3, az], [ax, ust + 0.16, az], [bx, ust + 0.16, bz], [-kx, 0, -kz], u + l / 4, u, 0, 1.2);
    dort([bx, ust + 0.16, bz], [ax, ust + 0.16, az], [ax + kx * G, ust + 0.16, az + kz * G], [bx + kx * G, ust + 0.16, bz + kz * G], [0, 1, 0], u + l / 4, u, 0, 0.22);
    dort([ax + kx * G, ust - 0.2, az + kz * G], [bx + kx * G, ust - 0.2, bz + kz * G], [bx + kx * G, ust + 0.16, bz + kz * G], [ax + kx * G, ust + 0.16, az + kz * G], [kx, 0, kz], u, u + l / 4, 0, 0.1);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  const mat = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide });
  const islak = smoothstep(0.25, 0.9, positionWorld.y);
  mat.colorNode = texture(dk.kaldirim.renk).rgb.mul(mix(vec3(0.24, 0.27, 0.2), vec3(0.92, 0.89, 0.83), islak)); mat.roughnessNode = mix(float(0.35), float(0.85), islak);
  const m = new THREE.Mesh(g, mat); m.receiveShadow = true; return m;
}

// ---------------- Ağaçlar ----------------
function yaprakDoku() {
  const S = 512, c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d'), r = rast(9);
  for (let i = 0; i < 2100; i++) {
    const a = r() * 6.283, d = Math.sqrt(r()) * 215, px = 256 + Math.cos(a) * d, py = 256 + Math.sin(a) * d * 0.9, l = 6 + r() * 7, t = r();
    x.save(); x.translate(px, py); x.rotate(r() * 6.283); x.fillStyle = `rgb(${34 + t * 50},${50 + t * 56},${20 + t * 22})`; x.beginPath(); x.ellipse(0, 0, l, l * 0.42, 0, 0, 7); x.fill(); x.strokeStyle = 'rgba(20,30,10,.4)'; x.beginPath(); x.moveTo(-l, 0); x.lineTo(l, 0); x.stroke(); x.restore();
  }
  // kenarda siyah hale olmasın: saydam yerlere yaprak rengi yaz
  const d = x.getImageData(0, 0, S, S); for (let i = 0; i < d.data.length; i += 4) if (d.data[i + 3] < 8) { d.data[i] = 46; d.data[i + 1] = 66; d.data[i + 2] = 26; }
  const t = new THREE.DataTexture(new Uint8Array(d.data.buffer), S, S); t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 4; t.needsUpdate = true; return t;
}

export function agaclariKur(h, carpisma) {
  const grup = new THREE.Group(), r = rast(21), yer = [];
  for (let i = 0; i < h.agaclar.length; i += 2) yer.push([h.agaclar[i], h.agaclar[i + 1]]);
  const yolIz = new Set(); for (const y of h.yollar) if (y.s < 6) for (let i = 2; i < y.p.length; i += 2) { const L = Math.hypot(y.p[i] - y.p[i - 2], y.p[i + 1] - y.p[i - 1]); for (let t = 0; t <= L; t += 2) yolIz.add(Math.round((y.p[i - 2] + (y.p[i] - y.p[i - 2]) * t / L) / 5) + ',' + Math.round((y.p[i - 1] + (y.p[i + 1] - y.p[i - 1]) * t / L) / 5)); }
  for (let z = h.z0; z < h.z1; z += 8) for (let x = h.x0; x < h.x1; x += 8) {
    const px = x + r() * 7, pz = z + r() * 7, y = h.yesil(px, pz);
    if (y < 100 || r() > (y > 200 ? 0.62 : 0.14) || h.kiyiya(px, pz) < 5) continue;
    if (yolIz.has(Math.round(px / 5) + ',' + Math.round(pz / 5)) || carpisma.daire(px, pz, 2.2) || h.binalarda?.(px, pz)) continue;
    yer.push([px, pz]);
  }
  // cadde ağaçları
  for (const y of h.yollar) if (y.s < 3 && !y.alt && !y.rampa && y.L > 20) for (const s of [-1, 1]) for (let L = 8 + r() * 6; L < y.L - 6; L += 13 + r() * 6) { if (r() < 0.45) continue; const q = h.yolNokta(y, L, (y.w / 2 + 1.5) * s); if (!h.kaldirimda(q.x, q.z) || h.kopru(q.x, q.z) !== null || h.yolBul(q.x, q.z, 1, 5) || carpisma.daire(q.x, q.z, 2.4)) continue; yer.push([q.x, q.z]); }
  for (const [x, z] of yer) { const u = h.yuzey(x, z) + 2.5, g = 0.17; carpisma.ekle(x - g, z, x + g, z, u); carpisma.ekle(x, z - g, x, z + g, u); }
  // gövde + yaprak kümeleri
  const gv = [new THREE.CylinderGeometry(0.13, 0.24, 3.4, 7).translate(0, 1.7, 0)];
  for (let i = 0; i < 4; i++) { const a = i * 1.7; gv.push(new THREE.CylinderGeometry(0.04, 0.1, 2.6, 5).translate(0, 1.3, 0).rotateZ(0.55 + (i % 2) * 0.25).rotateY(a).translate(0, 2.7 + i * 0.25, 0)); }
  const P = [], N = [], U = [], I = [], v = new THREE.Vector3(), q = new THREE.Quaternion(), e = new THREE.Euler();
  for (let k = 0; k < 46; k++) {
    const a = k * 2.399, yy = 1 - (k + 0.5) / 46 * 2, rr = Math.sqrt(1 - yy * yy), dol = 0.55 + r() * 0.45;
    const m = new THREE.Vector3(Math.cos(a) * rr * 2.3 * dol, 5.3 + yy * 1.95 * dol, Math.sin(a) * rr * 2.3 * dol), s = 1.05 + r() * 0.5; e.set(r() * 6, r() * 6, r() * 6); q.setFromEuler(e);
    const o = P.length / 3;
    for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { v.set(x * s, y * s, 0).applyQuaternion(q).add(m); P.push(v.x, v.y, v.z); v.sub(new THREE.Vector3(0, 4.6, 0)).normalize(); N.push(v.x, v.y, v.z); U.push(x / 2 + 0.5, y / 2 + 0.5); }
    I.push(o, o + 1, o + 2, o, o + 2, o + 3);
  }
  const yg = new THREE.BufferGeometry(); yg.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); yg.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); yg.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); yg.setIndex(I);
  const gg = birlestir(gv);
  const ym = new THREE.MeshStandardNodeMaterial({ map: yaprakDoku(), alphaTest: 0.45, side: THREE.DoubleSide, roughness: 1, envMapIntensity: 0.6 }); ym.normalNode = normalWorldGorus(); ym.envMapIntensity = 0.6;
  const gm = new THREE.MeshStandardNodeMaterial({ color: 0x4a3d31, roughness: 0.95 });
  // 300 m'lik kümeler halinde
  const kume = new Map(); for (const y of yer) { const k = Math.floor(y[0] / 160) + ',' + Math.floor(y[1] / 160); (kume.get(k) || kume.set(k, []).get(k)).push(y); }
  const M = new THREE.Matrix4(), S = new THREE.Vector3(), R = new THREE.Color();
  for (const l of kume.values()) {
    const a = new THREE.InstancedMesh(yg, ym, l.length), b = new THREE.InstancedMesh(gg, gm, l.length);
    l.forEach(([x, z], i) => { const s = 0.8 + r() * 0.75; q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), r() * 6.283); M.compose(v.set(x, h.yuzey(x, z) - 0.1, z), q, S.set(s, s * (0.9 + r() * 0.35), s)); a.setMatrixAt(i, M); b.setMatrixAt(i, M); a.setColorAt(i, R.setHSL(0.2 + r() * 0.08, 0.12 + r() * 0.16, 0.6 + r() * 0.22)); });
    for (const m of [a, b]) { m.castShadow = m.receiveShadow = true; m.computeBoundingSphere(); grup.add(m); }
  }
  grup.userData.sayi = yer.length;
  return grup;
}
const normalWorldGorus = () => normalViewGeometry; // arka yüzde çevrilmeyen normal: taç yuvarlak görünür

export function birlestir(l) {
  const p = [], n = [], idx = []; for (const g of l) { const o = p.length / 3; p.push(...g.attributes.position.array); n.push(...g.attributes.normal.array); idx.push(...Array.from(g.index.array, i => i + o)); }
  const c = new THREE.BufferGeometry(); c.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); c.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); c.setIndex(idx); return c;
}
