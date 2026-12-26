// Bütün malzemelerin paylaştığı değerler: gece mi, lamba rengi ne, kıyı haritası nerede.
import * as THREE from 'three/webgpu';
import { uniform, texture, positionWorld, vec2, vec3, mix, cross, normalize, transformNormalToView, float, max, length } from 'three/tsl';

export const gece = uniform(0);                          // 0 gündüz, 1 gece
export const lamba = uniform(new THREE.Color(1, 0.62, 0.3));

// Ufkun rengi, yöne göre: gök fotoğrafının ufuk şeridi beş katsayıya indirilir. Gök, pus ve su aynı rengi kullanır, ufukta dikiş kalmaz.
export const ufuk = Array.from({ length: 5 }, () => uniform(new THREE.Vector3()));
export const ufukRenk = yon => { const y = yon.xz.div(max(length(yon.xz), 1e-4)).toVar(); return max(ufuk[0].add(ufuk[1].mul(y.x)).add(ufuk[2].mul(y.y)).add(ufuk[3].mul(y.x.mul(y.x).sub(y.y.mul(y.y)))).add(ufuk[4].mul(y.x.mul(y.y).mul(2))), vec3(0)); };

let kiyiDoku, boyut;
export function kiyiHaritasi(h) {
  const { w, h: b, a } = h.kiyi, d = new Uint16Array(w * b * 4), T = THREE.DataUtils.toHalfFloat;
  for (let i = 0; i < w * b; i++) { d[i * 4] = T(Math.max(-60, Math.min(60, h.kiy[i]))); d[i * 4 + 1] = T(h.yes[i] / 255); d[i * 4 + 3] = T(1); }
  kiyiDoku = new THREE.DataTexture(d, w, b, THREE.RGBAFormat, THREE.HalfFloatType);
  kiyiDoku.magFilter = kiyiDoku.minFilter = THREE.LinearFilter; kiyiDoku.needsUpdate = true;
  boyut = { x: h.x0 - a / 2, z: h.z0 - a / 2, w: w * a, h: b * a };
}
const uvKiyi = () => positionWorld.xz.sub(vec2(boyut.x, boyut.z)).div(vec2(boyut.w, boyut.h));
export const kiyiD = () => texture(kiyiDoku, uvKiyi()).r;   // kıyıya uzaklık (metre, denizde eksi)
export const yesilD = () => texture(kiyiDoku, uvKiyi()).g;

// Sokak lambalarının yere düşen ışığı: haritanın mavi kanalına bir kez işlenir
export function lambaIsle(h, l) {
  const { w, h: n, a } = h.kiyi, B = new Float32Array(w * n), R = 4;
  for (const [x, , z, y] of l) {
    const X = (x + Math.sin(y) * 1.5 - h.x0) / a, Z = (z + Math.cos(y) * 1.5 - h.z0) / a;
    for (let j = Math.ceil(Z - R); j <= Z + R; j++) for (let i = Math.ceil(X - R); i <= X + R; i++) if (i >= 0 && j >= 0 && i < w && j < n) B[j * w + i] += Math.exp(-((i - X) ** 2 + (j - Z) ** 2) / 2.6);
  }
  for (let i = 0; i < w * n; i++) kiyiDoku.image.data[i * 4 + 2] = THREE.DataUtils.toHalfFloat(Math.min(1.4, B[i]));
  kiyiDoku.needsUpdate = true;
}
export const sokakIsigi = renk => renk.mul(lamba).mul(texture(kiyiDoku, uvKiyi()).b).mul(gece).mul(1.5);

// Doku normalini yatay zemine uygula. nm: 0-1 arası doku örneği
export const yatayNormal = (nm, guc, N) => {
  const n = nm.xy.mul(2).sub(1).mul(guc);
  return transformNormalToView(normalize(N.add(vec3(n.x, 0, n.y))));
};
export { mix, cross, float };
