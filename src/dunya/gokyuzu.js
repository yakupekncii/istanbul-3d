// Günün saatleri: güneş, gök, pus ve çevre ışığı birlikte değişir.
import * as THREE from 'three/webgpu';
import { CSMShadowNode } from 'three/addons/csm/CSMShadowNode.js';
import { uniform, positionWorld, positionLocal, cameraPosition, vec3, vec4, output, normalize, mix, smoothstep, hash, floor, step, pow, max, exp, float, length, Fn, dot, texture, atan, asin, vec2 } from 'three/tsl';
import { gece, ufuk, ufukRenk } from './ortak.js';
import { gokFoto } from './foto.js';

// guc: güneş, cevre: gökten gelen dolgu, pus: ufkun ton rengi, pusO: o tona ne kadar çekilir, pusP: ufkun parlaklığı, uzak: pusun yarıyı geçtiği uzaklık (m)
// kirmizi/mavi ışığın pusta sönme hızı (sac): mavi önce dağılır, uzak kıyı mavileşir. mavi: göğün koyuluğu. isikT/golgeT: ışıkta sıcak, gölgede serin renk ayarı
export const SAATLER = {
  sabah:  { ad: 'Sabah',     az: 98,  yk: 20.2, foto: 'qwantani_morning', fu: 0.6002, gokG: 0.62, gunes: 0xffd09a, guc: 8.4, cevre: 1, solgun: 0.55, pus: 0xc3cad4, pusO: 0.45, pusP: 1.02, uzak: 2100, sac: [0.8, 1, 1.25], mavi: 0.45, poz: 0.7, kontrast: 0.7, doygun: 1.2, isikT: [1.03, 1, 0.95], golgeT: [0.95, 1, 1.07], gece: 0 },
  ogle:   { ad: 'Öğle',      az: 222, yk: 47.9, foto: 'kloofendal_48d_partly_cloudy', fu: 0.5952, gokG: 0.8, gunes: 0xffecd0, guc: 9.5, cevre: 1.05, solgun: 0.6, pus: 0x9fbfe0, pusO: 0.6, pusP: 0.76, uzak: 2050, sac: [0.75, 1, 1.35], mavi: 0.62, poz: 0.62, kontrast: 0.68, doygun: 1.2, isikT: [1.02, 1, 0.96], golgeT: [0.97, 1, 1.04], gece: 0 },
  aksam:  { ad: 'Gün batımı', az: 262, yk: 6.9, foto: 'kloppenheim_06', fu: 0.6094, gokG: 0.52, gunes: 0xff9a50, guc: 7.5, cevre: 1, solgun: 0.5, pus: 0xe0b092, pusO: 0.4, pusP: 0.85, uzak: 2100, sac: [0.9, 1, 1.15], mavi: 0.35, poz: 0.84, kontrast: 0.7, doygun: 1.18, isikT: [1.03, 1, 0.95], golgeT: [0.96, 1, 1.07], gece: 0.3 },
  gece:   { ad: 'Gece',      az: 215, yk: 38, gunes: 0x8fb0e0, guc: 0.4, cevre: 1.1, solgun: 0, pus: 0x1c2030, pusO: 0, pusP: 1, uzak: 3000, sac: [1, 1, 1], mavi: 0, poz: 1.08, kontrast: 0.5, doygun: 1.12, isikT: [1, 1, 1], golgeT: [0.97, 1, 1.06], gece: 1 },
};
const GECE_UFUK = [0.052, 0.042, 0.045];

export class Gokyuzu {
  constructor(sahne, render, kamera, su) {
    Object.assign(this, { sahne, render, su });
    this.foto = {}; this.gok = this._gunduzKubbe(); sahne.add(this.gok);
    this.gunes = new THREE.DirectionalLight(0xffffff, 3); this.gunes.castShadow = true;
    const s = this.gunes.shadow; s.mapSize.set(2048, 2048); s.camera.near = 1; s.camera.far = 1400; s.bias = -0.0004; s.normalBias = 0.25;
    s.camera.left = s.camera.bottom = -200; s.camera.right = s.camera.top = 200;
    this.csm = new CSMShadowNode(this.gunes, { cascades: 3, maxFar: 420, mode: 'custom', customSplitsCallback: (n, y, u, l) => l.push(0.07, 0.27, 1), lightMargin: 260 }); this.csm.fade = true; s.shadowNode = this.csm;
    sahne.add(this.gunes, this.gunes.target);
    this.pusG = uniform(0.0004); this.sac = uniform(new THREE.Vector3(1, 1, 1)); this.yon = uniform(new THREE.Vector3(0, 1, 0)); this.gunesRenk = uniform(new THREE.Color());
    // Pus: yakın berrak, uzak ufkun rengine karışır. Alçakta yoğun, güneşe bakarken güneş renginde.
    sahne.fogNode = Fn(() => {
      const v = positionWorld.sub(cameraPosition).toVar(), d = length(v).toVar(), bak = pow(max(dot(v.div(d), this.yon), 0), 6);
      const kal = pow(d.mul(this.pusG), 1.35).mul(mix(float(1), float(0.6), smoothstep(10, 160, positionWorld.y)));
      return vec4(mix(ufukRenk(v).add(this.gunesRenk.mul(bak)), output.rgb, exp(this.sac.mul(kal).negate())), output.a);
    })();
    this.geceKubbe = this._geceKubbe(); sahne.add(this.geceKubbe);
    this.dolgu = new THREE.AmbientLight(0xffe3c4, 0); sahne.add(this.dolgu); this.cevreSahne = new THREE.Scene(); this.yerR = new THREE.MeshBasicNodeMaterial({ side: THREE.BackSide, fog: false }); this.cevreSahne.add(new THREE.Mesh(new THREE.SphereGeometry(300, 24, 8, 0, 6.2832, Math.PI * 0.51, Math.PI * 0.49), this.yerR)); this.pmrem = new THREE.PMREMGenerator(render);
  }
  // Fotoğraf gökyüzü: yalnız üst yarı saklı, güneşi oyundaki güneşin yönüne döndürülür
  _gunduzKubbe() {
    const bos = new THREE.DataTexture(new Uint8Array([90, 120, 160, 255]), 1, 1); bos.needsUpdate = true;
    this.gokDoku = texture(bos); this.gokDon = uniform(0); this.gokG = uniform(1); this.solgun = uniform(0); this.mavi = uniform(0);
    const m = new THREE.MeshBasicNodeMaterial({ side: THREE.BackSide, depthWrite: false, fog: false });
    m.colorNode = Fn(() => {
      const d = normalize(positionLocal), y = asin(d.y.clamp(-1, 1)).div(Math.PI / 2), u = atan(d.z, d.x).div(Math.PI * 2).add(this.gokDon);
      const h = pow(this.gokDoku.sample(vec2(u, y.clamp(0.003, 0.997))).rgb, vec3(2.2)).mul(5).mul(this.gokG).toVar();
      const mv = h.b.sub(h.r).div(max(h.b, 0.001)).mul(1.7).clamp(0, 1).mul(this.mavi), c = h.mul(mix(vec3(this.mavi.mul(0.15).add(1)), vec3(0.42, 0.66, 0.92), mv)).toVar(); // gök koyulaşır, bulut beyaz kalır
      const g = dot(c, vec3(0.2126, 0.7152, 0.0722)); // çevre ışığı pişerken mavi azaltılır: gölgeler mora kaçmaz
      return mix(mix(c, vec3(g).mul(vec3(1.02, 1, 0.98)), this.solgun), ufukRenk(d), smoothstep(0.075, 0.004, y));
    })();
    const k = new THREE.Mesh(new THREE.SphereGeometry(4400, 64, 32), m); k.renderOrder = -1; return k;
  }
  _geceKubbe() {
    const m = new THREE.MeshBasicNodeMaterial({ side: THREE.BackSide, depthWrite: false, fog: false });
    m.colorNode = Fn(() => {
      const d = normalize(positionLocal), y = max(d.y, 0);
      const zemin = mix(ufukRenk(d), vec3(0.004, 0.008, 0.021), pow(smoothstep(0, 0.55, y), 0.5)); // şehrin turuncu ışığı ufukta
      const p = d.mul(210), h = hash(floor(p).dot(vec3(1, 157, 113)).add(70000)), ic = length(p.sub(floor(p)).sub(0.5));
      const yildiz = step(0.9965, h).mul(smoothstep(0.34, 0, ic)).mul(smoothstep(0.08, 0.4, y)).mul(1.4);
      const ay = dot(d, this.yon), disk = smoothstep(0.99986, 0.9999, ay).mul(4).add(pow(max(ay, 0), 900).mul(0.25)).add(pow(max(ay, 0), 30).mul(0.018));
      return zemin.add(yildiz).add(vec3(0.85, 0.92, 1).mul(disk));
    })();
    const k = new THREE.Mesh(new THREE.SphereGeometry(4400, 48, 24), m); k.renderOrder = -1; return k;
  }
  // Fotoğrafın ufka yakın şeridi yöne göre beş katsayıya iner (sabit, x, z, iki katlı açı)
  _ufukOlc(s) {
    const K = ufuk.map(u => u.value.set(0, 0, 0)); if (!s.foto) { K[0].set(...GECE_UFUK); return; }
    const im = this.gokDoku.value.image, N = 128, M = 4, c = new OffscreenCanvas(N, M).getContext('2d', { willReadFrequently: true }), H = im.height;
    c.drawImage(im, 0, H * 0.9, im.width, H * 0.08, 0, 0, N, M); const p = c.getImageData(0, 0, N, M).data, t = new THREE.Color(s.pus), tl = t.r * 0.2126 + t.g * 0.7152 + t.b * 0.0722, r = new THREE.Vector3();
    for (let i = 0; i < N; i++) {
      r.set(0, 0, 0); for (let j = 0; j < M; j++) { const q = (j * N + i) * 4; r.x += (p[q] / 255) ** 2.2; r.y += (p[q + 1] / 255) ** 2.2; r.z += (p[q + 2] / 255) ** 2.2; } r.multiplyScalar(5 * s.gokG / M);
      const l = r.x * 0.2126 + r.y * 0.7152 + r.z * 0.0722; r.lerp(new THREE.Vector3(t.r, t.g, t.b).multiplyScalar(l / tl), s.pusO).multiplyScalar(s.pusP / N);
      const a = ((i + 0.5) / N - this.gokDon.value) * Math.PI * 2; [1, 2 * Math.cos(a), 2 * Math.sin(a), 2 * Math.cos(2 * a), 2 * Math.sin(2 * a)].forEach((k, n) => K[n].addScaledVector(r, k));
    }
  }
  async ayarla(ad) {
    const s = SAATLER[ad]; this.saat = ad;
    const a = THREE.MathUtils.degToRad(s.az), y = THREE.MathUtils.degToRad(s.yk);
    this.yon.value.set(Math.sin(a) * Math.cos(y), Math.sin(y), -Math.cos(a) * Math.cos(y));
    this.mavi.value = s.mavi;
    if (s.foto) { this.gokDoku.value = this.foto[ad] ||= await gokFoto(s.foto); this.gokDon.value = s.fu - Math.atan2(this.yon.value.z, this.yon.value.x) / (Math.PI * 2); this.gokG.value = s.gokG; }
    this._ufukOlc(s); const uf = new THREE.Color(...ufuk[0].value.toArray());
    const g = s.gece === 1; this.gok.visible = !g; this.geceKubbe.visible = g;
    this.gunes.color.set(s.gunes); this.gunes.intensity = s.guc; gece.value = s.gece;
    this.gunesRenk.value.set(s.gunes).multiplyScalar(g ? 0 : 0.3); this.pusG.value = 1 / s.uzak; this.sac.value.set(...s.sac);
    this.render.toneMappingExposure = s.poz;
    const u = this.su.userData.u; u.gunes.value.copy(this.yon.value); u.gunesRenk.value.set(s.gunes).multiplyScalar(g ? 0.12 : 1.1); u.gok.value.copy(uf);
    // çevre ışığı: o anki gökten
    this.solgun.value = s.solgun; const kubbe = g ? this.geceKubbe : this.gok, eb = kubbe.parent; this.cevreSahne.add(kubbe);
    this.yerR.color.copy(uf).lerp(new THREE.Color(0x8a7860), 0.6).multiplyScalar(g ? 0.12 : 0.7); this.dolgu.intensity = g ? 0.16 : s.guc * 0.02;
    const rt = this.pmrem.fromScene(this.cevreSahne, 0, 1, 20000); this.sahne.environment = rt.texture; this.sahne.environmentIntensity = s.cevre;
    this.solgun.value = 0; eb.add(kubbe); this.eski?.dispose(); this.eski = rt;
  }
  izle(p) {
    this.csm.lights?.forEach((l, i) => { l.shadow.normalBias = [0.02, 0.06, 0.22][i]; l.shadow.bias = [-0.00005, -0.00015, -0.0004][i]; });
    this.gok.position.set(p.x, 0, p.z); this.geceKubbe.position.set(p.x, 0, p.z);
    this.gunes.target.position.copy(p); this.gunes.position.copy(p).addScaledVector(this.yon.value, 500); this.gunes.target.updateMatrixWorld();
  }
}
