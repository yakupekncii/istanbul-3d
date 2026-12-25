// Günün saatleri: güneş, gök, pus ve çevre ışığı birlikte değişir.
import * as THREE from 'three/webgpu';
import { CSMShadowNode } from 'three/addons/csm/CSMShadowNode.js';
import { fog, uniform, positionWorld, positionLocal, cameraPosition, vec3, normalize, mix, smoothstep, hash, floor, step, pow, max, exp, float, length, Fn, dot, texture, atan, asin, vec2 } from 'three/tsl';
import { gece } from './ortak.js';
import { gokFoto } from './foto.js';

export const SAATLER = {
  sabah:  { ad: 'Sabah',     az: 98,  yk: 20.2, foto: 'qwantani_morning', fu: 0.6002, gokG: 0.62, gunes: 0xffdcb0, guc: 6, cevre: 1, pus: 0xb9c4cc, pusG: 0.00024, turb: 4,   ray: 1.6, poz: 0.72, gece: 0 },
  ogle:   { ad: 'Öğle',      az: 165, yk: 47.9, foto: 'kloofendal_48d_partly_cloudy', fu: 0.5952, gokG: 0.8, gunes: 0xfff1dc, guc: 7.5, cevre: 1,  pus: 0xa9c0d4, pusG: 0.00007, turb: 1.4, ray: 0.9, poz: 0.66, gece: 0 },
  aksam:  { ad: 'Gün batımı', az: 262, yk: 6.9, foto: 'kloppenheim_06', fu: 0.6094, gokG: 0.52, gunes: 0xffa562, guc: 5.2, cevre: 1,  pus: 0xd0a07c, pusG: 0.0003,  turb: 6,   ray: 2.4, poz: 0.86, gece: 0.3 },
  gece:   { ad: 'Gece',      az: 215, yk: 38, gunes: 0x8fb0e0, guc: 0.34, cevre: 0.9, pus: 0x141a26, pusG: 0.00034, turb: 2,   ray: 1,   poz: 1.0, gece: 1 },
};

export class Gokyuzu {
  constructor(sahne, render, kamera, su) {
    Object.assign(this, { sahne, render, su });
    this.pusRenk = uniform(new THREE.Color()); this.foto = {}; this.gok = this._gunduzKubbe(); sahne.add(this.gok);
    this.gunes = new THREE.DirectionalLight(0xffffff, 3); this.gunes.castShadow = true;
    const s = this.gunes.shadow; s.mapSize.set(2048, 2048); s.camera.near = 1; s.camera.far = 1400; s.bias = -0.0004; s.normalBias = 0.25;
    s.camera.left = s.camera.bottom = -200; s.camera.right = s.camera.top = 200;
    this.csm = new CSMShadowNode(this.gunes, { cascades: 3, maxFar: 420, mode: 'practical', lightMargin: 260 }); this.csm.fade = true; s.shadowNode = this.csm;
    sahne.add(this.gunes, this.gunes.target);
    this.pusG = uniform(0.0002); this.yon = uniform(new THREE.Vector3(0, 1, 0)); this.gunesRenk = uniform(new THREE.Color());
    // Pus alçakta yoğun, güneşe bakarken güneş renginde
    const v = positionWorld.sub(cameraPosition), d = length(v), bak = pow(max(dot(normalize(v), this.yon), 0), 6);
    const yog = float(1).sub(exp(d.mul(this.pusG).negate())).mul(mix(float(1), float(0.55), smoothstep(0, 160, positionWorld.y)));
    sahne.fogNode = fog(mix(this.pusRenk, this.gunesRenk, bak.mul(0.35)), yog);
    this.geceKubbe = this._geceKubbe(); sahne.add(this.geceKubbe);
    this.dolgu = new THREE.AmbientLight(0xffe3c4, 0); sahne.add(this.dolgu); this.cevreSahne = new THREE.Scene(); this.yerR = new THREE.MeshBasicNodeMaterial({ side: THREE.BackSide, fog: false }); this.cevreSahne.add(new THREE.Mesh(new THREE.SphereGeometry(300, 24, 8, 0, 6.2832, Math.PI * 0.51, Math.PI * 0.49), this.yerR)); this.pmrem = new THREE.PMREMGenerator(render);
  }
  // Fotoğraf gökyüzü: yalnız üst yarı saklı, güneşi oyundaki güneşin yönüne döndürülür
  _gunduzKubbe() {
    const bos = new THREE.DataTexture(new Uint8Array([90, 120, 160, 255]), 1, 1); bos.needsUpdate = true;
    this.gokDoku = texture(bos); this.gokDon = uniform(0); this.gokG = uniform(1); this.solgun = uniform(0);
    const m = new THREE.MeshBasicNodeMaterial({ side: THREE.BackSide, depthWrite: false, fog: false });
    m.colorNode = Fn(() => {
      const d = normalize(positionLocal), y = asin(d.y.clamp(-1, 1)).div(Math.PI / 2), u = atan(d.z, d.x).div(Math.PI * 2).add(this.gokDon);
      const c = pow(this.gokDoku.sample(vec2(u, y.clamp(0.003, 0.997))).rgb, vec3(2.2)).mul(5).mul(this.gokG);
      const g = dot(c, vec3(0.2126, 0.7152, 0.0722)); // çevre ışığı pişerken mavi azaltılır: gölgeler mora kaçmaz
      return mix(mix(c, vec3(g).mul(vec3(1.02, 1, 0.98)), this.solgun), this.pusRenk.mul(this.gokG), smoothstep(0.05, -0.01, y).mul(0.55));
    })();
    const k = new THREE.Mesh(new THREE.SphereGeometry(4400, 64, 32), m); k.renderOrder = -1; return k;
  }
  _geceKubbe() {
    const m = new THREE.MeshBasicNodeMaterial({ side: THREE.BackSide, depthWrite: false, fog: false });
    m.colorNode = Fn(() => {
      const d = normalize(positionLocal), y = max(d.y, 0);
      const zemin = mix(vec3(0.082, 0.062, 0.058), vec3(0.004, 0.008, 0.021), pow(smoothstep(0, 0.55, y), 0.5)); // şehrin turuncu ışığı ufukta
      const p = d.mul(210), h = hash(floor(p).dot(vec3(1, 157, 113)).add(70000)), ic = length(p.sub(floor(p)).sub(0.5));
      const yildiz = step(0.9965, h).mul(smoothstep(0.34, 0, ic)).mul(smoothstep(0.08, 0.4, y)).mul(1.4);
      const ay = dot(d, this.yon), disk = smoothstep(0.99986, 0.9999, ay).mul(4).add(pow(max(ay, 0), 900).mul(0.25)).add(pow(max(ay, 0), 30).mul(0.018));
      return zemin.add(yildiz).add(vec3(0.85, 0.92, 1).mul(disk));
    })();
    const k = new THREE.Mesh(new THREE.SphereGeometry(4400, 48, 24), m); k.renderOrder = -1; return k;
  }
  async ayarla(ad) {
    const s = SAATLER[ad]; this.saat = ad;
    const a = THREE.MathUtils.degToRad(s.az), y = THREE.MathUtils.degToRad(s.yk);
    this.yon.value.set(Math.sin(a) * Math.cos(y), Math.sin(y), -Math.cos(a) * Math.cos(y));
    
    if (s.foto) { this.gokDoku.value = this.foto[ad] ||= await gokFoto(s.foto); this.gokDon.value = s.fu - Math.atan2(this.yon.value.z, this.yon.value.x) / (Math.PI * 2); this.gokG.value = s.gokG; }
    const g = s.gece === 1; this.gok.visible = !g; this.geceKubbe.visible = g;
    this.gunes.color.set(s.gunes); this.gunes.intensity = s.guc; gece.value = s.gece;
    this.gunesRenk.value.set(s.gunes).multiplyScalar(g ? 0.1 : 1); this.pusRenk.value.set(s.pus); this.pusG.value = s.pusG;
    this.render.toneMappingExposure = s.poz;
    const u = this.su.userData.u; u.gunes.value.copy(this.yon.value); u.gunesRenk.value.set(s.gunes).multiplyScalar(g ? 0.12 : 1.1); u.gok.value.set(s.pus).multiplyScalar(g ? 0.9 : 1.3);
    // çevre ışığı: o anki gökten
    this.solgun.value = 0.72; const kubbe = g ? this.geceKubbe : this.gok, eb = kubbe.parent; this.cevreSahne.add(kubbe);
    this.yerR.color.set(s.pus).lerp(new THREE.Color(0x8a7860), 0.6).multiplyScalar(g ? 0.5 : 0.75); this.dolgu.intensity = g ? 0.05 : s.guc * 0.06;
    const rt = this.pmrem.fromScene(this.cevreSahne, 0, 1, 20000); this.sahne.environment = rt.texture; this.sahne.environmentIntensity = s.cevre;
    this.solgun.value = 0; eb.add(kubbe); this.eski?.dispose(); this.eski = rt;
  }
  izle(p) {
    this.csm.lights?.forEach((l, i) => { l.shadow.normalBias = [0.03, 0.07, 0.22][i]; l.shadow.bias = [-0.0001, -0.0002, -0.0004][i]; });
    this.gok.position.set(p.x, 0, p.z); this.geceKubbe.position.set(p.x, 0, p.z);
    this.gunes.target.position.copy(p); this.gunes.position.copy(p).addScaledVector(this.yon.value, 500); this.gunes.target.updateMatrixWorld();
  }
}
