// Tepeler ve kıyı duvarı. Ağaçlar agac.js içinde.
import * as THREE from 'three/webgpu';
import { texture, positionWorld, mix, vec2, vec3, smoothstep, Discard, Fn, float, fwidth } from 'three/tsl';
import { kiyiD, sokakIsigi } from './ortak.js';
import { tasDose, tasNormal } from './doseme.js';

export { agaclariKur } from './agac.js';

export function araziKur(h, dk) {
  const grup = new THREE.Group(), { a, w, h: n } = h.arazi;
  const p = new Float32Array(w * n * 3);
  for (let j = 0; j < n; j++) for (let i = 0; i < w; i++) { const o = j * w + i; p[o * 3] = h.x0 + i * a; p[o * 3 + 1] = h.yuk[o]; p[o * 3 + 2] = h.z0 + j * a; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  const mat = new THREE.MeshStandardNodeMaterial();
  // Taş ile çimin arasında taş bordür, çim kenarında ve ağaç diplerinde çıplak toprak var
  const P = positionWorld.xz, tas = tasDose(h, dk), K = tas.kir, d = K.r.sub(0.5).mul(8), f = fwidth(P.x).add(fwidth(P.y)).mul(0.5).add(0.01), ye = smoothstep(float(0.17).sub(f), float(0.17).add(f), d).toVar(), bor = smoothstep(f.negate(), f, d).mul(ye.oneMinus());
  const c1 = texture(dk.cimen.renk, P.div(2)), c2 = texture(dk.cimen.renk, vec2(P.x.mul(0.8).add(P.y.mul(0.6)), P.y.mul(0.8).sub(P.x.mul(0.6))).div(3.1)), cy = texture(dk.cimen.normal, P.div(2)), n1 = texture(dk.asfalt.normal, P.div(53)).b.sub(0.84).mul(6), n2 = texture(dk.asfalt.normal, P.yx.div(13)).b.sub(0.84).mul(6), tane = texture(dk.foto.asfalt_eski.renk, P.div(1.7)).r.div(dk.foto.asfalt_eski.ort[0]);
  const topr = smoothstep(0.35, 0.7, K.b.add(smoothstep(1.3, 0.2, d).mul(0.42)).add(n2.mul(0.3)).add(c1.g.sub(0.1).mul(-1.2))), cim = mix(c1.rgb, c2.rgb, smoothstep(-0.2, 0.2, n2)).mul(mix(vec3(0.95, 1.05, 0.9), vec3(1.5, 1.22, 0.86), smoothstep(-0.2, 0.75, n1))).mul(n2.mul(0.2).add(1)), toprak = mix(vec3(0.088, 0.066, 0.045), vec3(0.15, 0.093, 0.04), smoothstep(1.15, 1.5, tane).mul(0.75)).mul(tane.mul(0.5).add(0.5));
  const golge = K.b.mul(0.22).oneMinus(), renk = mix(mix(tas.renk, vec3(0.165, 0.16, 0.148).mul(tane.mul(0.4).add(0.6)), bor), mix(cim, toprak, topr), ye).mul(golge).toVar();
  // Kıyı kesimi yalnız deniz kenarındaki parçalarda. Arazi en son çizilir: yolun, yapının altında kalan piksel hesaplanmaz
  mat.colorNode = renk; mat.emissiveNode = sokakIsigi(renk);
  mat.roughnessNode = mix(tas.pur, float(0.95), ye);
  mat.normalNode = tasNormal(mix(tas.n, cy.xy.mul(2).sub(1).mul(topr.mul(0.6).oneMinus()), ye));
  const kiyi = mat.clone(); kiyi.colorNode = Fn(() => { Discard(kiyiD().lessThan(0)); return renk; })();
  // 400 m'lik parçalara böl: görünmeyen parça çizilmez
  const PR = 50, nor = normalHesap(h);
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  const delik = new Set(h.delik);
  for (let J = 0; J < n - 1; J += PR) for (let I = 0; I < w - 1; I += PR) {
    let deniz = false; const idx = [], pp = [], nn = [], W = Math.min(PR, w - 1 - I) + 1, N = Math.min(PR, n - 1 - J) + 1;
    for (let j = 0; j < N; j++) for (let i = 0; i < W; i++) { const o = ((J + j) * w + I + i) * 3; pp.push(p[o], p[o + 1], p[o + 2]); nn.push(nor[o], nor[o + 1], nor[o + 2]); }
    for (let j = 0; j < N - 1; j++) for (let i = 0; i < W - 1; i++) {
      if (h.kiyiya(h.x0 + (I + i + 0.5) * a, h.z0 + (J + j + 0.5) * a) < -12 || delik.has((J + j) * (w - 1) + I + i)) continue;
      deniz ||= h.kiyiya(h.x0 + (I + i + 0.5) * a, h.z0 + (J + j + 0.5) * a) < 14; const o = j * W + i; idx.push(o, o + W, o + 1, o + 1, o + W, o + W + 1);
    }
    if (!idx.length) continue;
    const c = new THREE.BufferGeometry(); c.setAttribute('position', new THREE.Float32BufferAttribute(pp, 3)); c.setAttribute('normal', new THREE.Float32BufferAttribute(nn, 3)); c.setIndex(idx);
    const m = new THREE.Mesh(c, deniz ? kiyi : mat); m.receiveShadow = true; m.renderOrder = 2; grup.add(m);
  }
  for (const t of h.karolar('arazi')) { const pp = [], nn = []; for (let i = 0; i < t.p.length; i += 2) { const x = t.x + t.p[i] / 100, z = t.z + t.p[i + 1] / 100; pp.push(x, h.zemin(x, z), z); nn.push(0, 1, 0); } const c = new THREE.BufferGeometry(); c.setAttribute('position', new THREE.Float32BufferAttribute(pp, 3)); c.setAttribute('normal', new THREE.Float32BufferAttribute(nn, 3)); c.setIndex(new THREE.BufferAttribute(t.i, 1)); const m = new THREE.Mesh(c, kiyi); m.receiveShadow = true; m.renderOrder = 2; grup.add(m); }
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

export function birlestir(l) {
  const p = [], n = [], idx = []; for (const g of l) { const o = p.length / 3; p.push(...g.attributes.position.array); n.push(...g.attributes.normal.array); idx.push(...Array.from(g.index.array, i => i + o)); }
  const c = new THREE.BufferGeometry(); c.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); c.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); c.setIndex(idx); return c;
}
