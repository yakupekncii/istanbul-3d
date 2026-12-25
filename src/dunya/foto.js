// Fotoğraftan alınmış yüzeyler (Poly Haven, CC0). Hazırlayan araç: araclar/doku-hazirla.py
import * as THREE from 'three/webgpu';

const YOL = import.meta.env.BASE_URL + 'doku/', yukleyici = new THREE.TextureLoader();
// Dokunun ortalama rengi (doğrusal): malzeme rengi buna bölünür, yalnız gerçek ayrıntı kalır
const dog = c => c.map(v => Math.pow(v, 2.2));
const ZEMIN = { asfalt: [0.511, 0.495, 0.483], asfalt_eski: [0.297, 0.295, 0.277], asfalt_genis: [0.343, 0.329, 0.346], meydan: [0.435, 0.388, 0.332], kaldirim: [0.434, 0.365, 0.304], parke: [0.409, 0.375, 0.334] };
export const DUVAR = ['siva', 'tugla', 'tas', 'kesme', 'kiremit', 'beton'];
export const DUVAR_ORT = [[0.533, 0.488, 0.444], [0.358, 0.216, 0.106], [0.621, 0.559, 0.463], [0.275, 0.234, 0.17], [0.506, 0.277, 0.149], [0.551, 0.54, 0.53]].map(dog);

async function zemin(ad) {
  const [renk, yuzey] = await Promise.all(['_renk', '_yuzey'].map(e => yukleyici.loadAsync(YOL + ad + e + '.webp')));
  for (const t of [renk, yuzey]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 16; } renk.colorSpace = THREE.SRGBColorSpace;
  return { renk, yuzey, ort: dog(ZEMIN[ad]) };
}
async function katmanlar(ek, srgb) {
  const N = 1024, veri = new Uint8Array(N * N * 4 * DUVAR.length), c = new OffscreenCanvas(N, N).getContext('2d', { willReadFrequently: true });
  const R = await Promise.all(DUVAR.map(ad => yukleyici.loadAsync(YOL + ad + ek + '.webp')));
  R.forEach((t, k) => { c.setTransform(1, 0, 0, -1, 0, N); c.drawImage(t.image, 0, 0); veri.set(c.getImageData(0, 0, N, N).data, k * N * N * 4); });
  const t = new THREE.DataArrayTexture(veri, N, N, DUVAR.length); t.format = THREE.RGBAFormat; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 16; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t;
}
export async function fotoYukle() {
  const [renk, yuzey, ...z] = await Promise.all([katmanlar('_renk', true), katmanlar('_yuzey', false), ...Object.keys(ZEMIN).map(zemin)]);
  return { duvar: { renk, yuzey }, ...Object.fromEntries(Object.keys(ZEMIN).map((ad, i) => [ad, z[i]])) };
}
export async function gokFoto(ad) {
  const t = await yukleyici.loadAsync(YOL + 'gok_' + ad + '.webp'); t.wrapS = THREE.RepeatWrapping; t.minFilter = THREE.LinearFilter; t.generateMipmaps = false; t.anisotropy = 1; return t;
}
