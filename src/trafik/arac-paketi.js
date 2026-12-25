// Hazır araç modelleri: "Generic passenger car pack", Comrade1280, CC-BY 4.0. Çeviren araç: araclar/arac-hazirla.mjs
import * as THREE from 'three/webgpu';
import { attribute, texture, uv, vec2, vec3, float, mix, step, smoothstep, fract, floor } from 'three/tsl';
import { gece, sokakIsigi } from '../dunya/ortak.js';
import { turu } from '../dunya/yigin.js';
import { TIPLER, yaziDoku } from './arac-model.js';

const KOK = import.meta.env.BASE_URL;
export async function paketYukle() {
  const dl = new THREE.TextureLoader(), [meta, bin, govde, optik] = await Promise.all([fetch(KOK + 'model/araclar.json').then(r => r.json()), fetch(KOK + 'model/araclar.bin').then(r => r.arrayBuffer()), dl.loadAsync(KOK + 'doku/arac_govde.webp'), dl.loadAsync(KOK + 'doku/arac_optik.webp')]);
  for (const t of [govde, optik]) { t.flipY = false; t.anisotropy = 8; } optik.colorSpace = THREE.SRGBColorSpace;
  const geo = {}; for (const ad in meta.tip) { const { L, W, H, aks, r, iz, tek } = meta.tip[ad]; TIPLER[ad] = { L, W, H, aks, r, iz, tek, paket: 1 }; geo[ad] = parca(bin, meta.tip[ad], TIPLER[ad]); }
  return { geo, teker: meta.teker.map(m => parca(bin, m)), get mat() { return this._m ||= malzeme(govde, optik); } }; // malzeme sokak ışığı haritası hazır olunca kurulur
}
function parca(bin, m, T) {
  const f = (d, [o, n], K, b) => Float32Array.from(new K(bin, o, n), v => v / b), n = m.p[1] / 3, p = f(0, m.p, Int16Array, 32767).map(v => v * m.en), n4 = new Int8Array(bin, ...m.n), u = f(0, m.u, Uint16Array, 65535), t = new Int8Array(bin, ...m.t), I = [...new Uint16Array(bin, ...m.i)];
  const P = [...p], N = [], U = [...u], R = [], Y = []; for (let i = 0; i < n; i++) { N.push(n4[i * 4] / 127, n4[i * 4 + 1] / 127, n4[i * 4 + 2] / 127); R.push(1, 1, 1, t[i * 2]); Y.push(t[i * 2 + 1]); }
  const kur = () => { const g = new THREE.BufferGeometry(), F = (a, l, s) => g.setAttribute(a, new THREE.Float32BufferAttribute(l, s)); F('position', P, 3); F('normal', N, 3); F('uv', U, 2); F('renk', R, 4); F('cam', Y, 1); g.setIndex(I); return g; };
  if (T) { // plakalar: tampona ışın atıp yüzeyin hemen önüne koy
    const M = new THREE.Mesh(kur(), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })), ray = new THREE.Raycaster();
    for (const s of [1, -1]) { const y = s > 0 ? T.H * 0.27 : T.H * 0.4, z = [-0.055, 0.055].map(d => Math.max(...[-0.24, -0.12, 0, 0.12, 0.24].map(x => { ray.set(new THREE.Vector3(x, y + d, s * 4), new THREE.Vector3(0, 0, -s)); const c = ray.intersectObject(M)[0]; return c ? s * c.point.z : 0; }))), o = P.length / 3;
      for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { P.push(s * (a - 0.5) * 0.5, y + (b - 0.5) * 0.11, s * (z[b] + 0.012)); N.push(0, 0, s); U.push(a + 10, b / 8); R.push(1, 1, 1, 4); Y.push(s); } I.push(o, o + 1, o + 2, o, o + 2, o + 3); }
  }
  return kur();
}
function malzeme(govde, optik) {
  const m = new THREE.MeshStandardNodeMaterial(), e = attribute('ek', 'vec4'), cam = turu(2), yazi = turu(4), opt = turu(5), gvd = turu(0), on = step(0, attribute('cam', 'float')), fren = step(0.45, fract(e.w)), sut = floor(e.w).mod(4);
  const d = texture(govde, uv()).rgb, o = texture(optik, uv()).rgb, t = texture(yaziDoku(), vec2(uv().x.sub(10).add(sut).div(4), uv().y)).rgb, boya = d.g.mul(gvd), metal = d.b.mul(d.g.oneMinus()).mul(gvd);
  const taban = mix(mix(mix(mix(vec3(d.r.pow(2.2)).mul(0.85), e.rgb.mul(d.r), d.g), vec3(0.012, 0.015, 0.018), cam), o, opt), t, yazi);
  m.colorNode = taban; m.metalnessNode = metal.mul(0.85).add(boya.mul(0.2)); m.roughnessNode = mix(mix(float(0.68), float(0.24), metal), float(0.25), boya).mul(cam.add(opt).oneMinus()).add(cam.mul(0.05)).add(opt.mul(0.1));
  const kir = smoothstep(0.03, 0.14, o.r.sub(o.g.mul(3))), ak = smoothstep(0.1, 0.45, o.g.min(o.b)), stop = opt.mul(on.oneMinus()).mul(kir), far = opt.mul(on).mul(ak);
  m.emissiveNode = vec3(1, 0.03, 0.02).mul(stop).mul(fren.mul(gece.mul(1.6).add(1.1)).add(gece.mul(0.7))).add(vec3(1, 0.95, 0.86).mul(far).mul(gece.mul(6).add(0.12))).add(sokakIsigi(taban).mul(boya).mul(0.5)); return m;
}
