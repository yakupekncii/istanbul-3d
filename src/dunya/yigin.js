// Aynı parçadan binlercesini tek çizimle göstermek için ortak yardımcılar.
import * as THREE from 'three/webgpu';
import { attribute, vec3, float, mix, step, smoothstep, hash, positionLocal, uv, abs, fract } from 'three/tsl';
import { gece, sokakIsigi } from './ortak.js';

export class Yigin {
  constructor(geo, mat, en, golge = false) {
    this.m = new THREE.InstancedMesh(geo, mat, en); this.ek = new THREE.InstancedBufferAttribute(new Float32Array(en * 4), 4); geo.setAttribute('ek', this.ek);
    this.m.count = 0; this.m.frustumCulled = false; this.m.castShadow = golge; this.m.receiveShadow = true; this.en = en; this.n = 0;
    this.m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.ek.setUsage(THREE.DynamicDrawUsage);
  }
  bas() { this.n = 0; }
  // y ekseni etrafında dönük, eksen başına ölçekli yerleştirme
  koy(x, y, z, a, sx, sy, sz, r, g, b, t) {
    if (this.n >= this.en) return; const e = this.m.instanceMatrix.array, o = this.n * 16, c = Math.cos(a), s = Math.sin(a);
    e[o] = c * sx; e[o + 1] = 0; e[o + 2] = -s * sx; e[o + 3] = 0; e[o + 4] = 0; e[o + 5] = sy; e[o + 6] = 0; e[o + 7] = 0; e[o + 8] = s * sz; e[o + 9] = 0; e[o + 10] = c * sz; e[o + 11] = 0; e[o + 12] = x; e[o + 13] = y; e[o + 14] = z; e[o + 15] = 1;
    const k = this.ek.array, q = this.n * 4; k[q] = r; k[q + 1] = g; k[q + 2] = b; k[q + 3] = t; this.n++;
  }
  koyM(M, r, g, b, t) { if (this.n >= this.en) return; M.toArray(this.m.instanceMatrix.array, this.n * 16); const k = this.ek.array, q = this.n * 4; k[q] = r; k[q + 1] = g; k[q + 2] = b; k[q + 3] = t; this.n++; }
  bitir() { this.m.count = this.n; this.m.visible = this.n > 0; this.m.instanceMatrix.needsUpdate = true; this.ek.needsUpdate = true; }
}

// Renkli kutulardan parça kur. tur: 0 örnek renginde, 1 kendi rengi, 2 cam, 3 metal
export class Kalip {
  constructor() { this.p = []; this.n = []; this.r = []; this.u = []; this.i = []; }
  ekle(geo, renk = 0xffffff, tur = 1) {
    const k = new THREE.Color(renk), o = this.p.length / 3, g = geo, P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv;
    for (let i = 0; i < P.count; i++) { this.p.push(P.getX(i), P.getY(i), P.getZ(i)); this.n.push(N.getX(i), N.getY(i), N.getZ(i)); this.r.push(k.r, k.g, k.b, tur); this.u.push(U ? U.getX(i) : 0, U ? U.getY(i) : 0); }
    const I = g.index ? g.index.array : Array.from({ length: P.count }, (_, i) => i); for (const v of I) this.i.push(o + v); return this;
  }
  kutu(w, h, d, x, y, z, renk, tur, rx = 0, ry = 0) { const g = new THREE.BoxGeometry(w, h, d); if (rx) g.rotateX(rx); if (ry) g.rotateY(ry); return this.ekle(g.translate(x, y, z), renk, tur); }
  sil(r0, r1, h, x, y, z, renk, tur, b = 8, rx = 0, rz = 0) { const g = new THREE.CylinderGeometry(r1, r0, h, b); if (rx) g.rotateX(rx); if (rz) g.rotateZ(rz); return this.ekle(g.translate(x, y, z), renk, tur); }
  geo() { const g = new THREE.BufferGeometry(), F = (a, l, s) => g.setAttribute(a, new THREE.Float32BufferAttribute(l, s)); F('position', this.p, 3); F('normal', this.n, 3); F('renk', this.r, 4); F('uv', this.u, 2); F('cam', this.k || new Float32Array(this.p.length / 3), 1); g.setIndex(this.i); return g; }
}
export const turu = k => { const t = attribute('renk', 'vec4').w; return step(k - 0.5, t).mul(step(t, k + 0.5)); };

export function parcaMat({ cift = false } = {}) {
  const m = new THREE.MeshStandardNodeMaterial({ side: cift ? THREE.DoubleSide : THREE.FrontSide }), r = attribute('renk', 'vec4'), e = attribute('ek', 'vec4'), boya = turu(0), cam = turu(2), metal = turu(3);
  const s = hash(e.w.mul(91.7)), perde = step(0.35, s).mul(step(uv().x.sub(0.5).abs().mul(2).oneMinus(), s.mul(0.55))), stor = step(0.72, hash(e.w.mul(37.3))).mul(step(hash(e.w.mul(11.9)).mul(0.6).add(0.35), uv().y));
  const camR = mix(vec3(0.018, 0.024, 0.03), vec3(0.42, 0.39, 0.34), perde.max(stor).mul(0.75));
  const taban = mix(r.rgb.mul(mix(vec3(1), e.rgb, boya)), camR, cam);
  m.colorNode = taban; m.roughnessNode = mix(mix(float(0.82), float(0.42), metal), float(0.06), cam); m.metalnessNode = metal.mul(0.5);
  const yanik = step(0.66, hash(e.w.mul(5.77))), ton = hash(e.w.mul(3.1));
  m.emissiveNode = mix(vec3(1, 0.5, 0.18), vec3(1, 0.78, 0.5), ton).mul(ton.mul(0.8).add(0.5)).mul(perde.max(stor).mul(-0.45).add(1)).mul(smoothstep(-0.1, 1, uv().y).mul(0.7).add(0.4)).mul(cam).mul(yanik).mul(gece).mul(1.15).add(sokakIsigi(taban).mul(0.45));
  return m;
}
