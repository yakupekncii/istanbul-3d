// Ekrandaki göstergeler: hız, küçük harita, sokak adı, yer kartı.
import { YERLER } from './yerler.js';
import { metre } from '../harita.js';
const $ = i => document.getElementById(i), OL = 0.5; // küçük harita: 1 m = 0,5 piksel

export class Arayuz {
  constructor(h) {
    this.h = h; this.yer = YERLER.map(([ad, la, lo, r, yil, metin]) => { const [x, z] = metre(h.geo, la, lo); return { ad, x, z, r, yil, metin }; });
    this.bulunan = new Set(JSON.parse(localStorage.getItem('istanbul3d-yerler') || '[]')); this.son = null; this.t = 0; this.H = this._harita(); this.m = $('harita').getContext('2d'); this._sayac();
  }
  _harita() {
    const h = this.h, c = document.createElement('canvas'); c.width = (h.x1 - h.x0) * OL; c.height = (h.z1 - h.z0) * OL; const g = c.getContext('2d');
    g.fillStyle = '#1b2023'; g.fillRect(0, 0, c.width, c.height); g.scale(OL, OL); g.translate(-h.x0, -h.z0);
    const { a, w, h: n } = h.kiyi, im = new ImageData(w, n); for (let i = 0; i < w * n; i++) { const d = h.kiy[i] < 0, y = h.yes[i] > 100, o = i * 4; [im.data[o], im.data[o + 1], im.data[o + 2], im.data[o + 3]] = d ? [22, 58, 74, 255] : y ? [36, 52, 40, 255] : [31, 36, 39, 255]; }
    const k = document.createElement('canvas'); k.width = w; k.height = n; k.getContext('2d').putImageData(im, 0, 0); g.drawImage(k, h.x0 - a / 2, h.z0 - a / 2, w * a, n * a);
    const ciz = (p, kapa) => { g.beginPath(); for (let i = 0; i < p.length; i += 2) g[i ? 'lineTo' : 'moveTo'](p[i], p[i + 1]); if (kapa) g.closePath(); };
    g.fillStyle = '#3a4145'; for (const b of h.binalar) { ciz(b.p, true); g.fill(); }
    g.lineCap = g.lineJoin = 'round'; for (const y of [...h.yollar].sort((p, q) => q.s - p.s)) { ciz(y.p); g.lineWidth = Math.max(y.s < 3 ? 9 : y.s > 6 ? 2.6 : 4.5, y.s > 6 ? 0 : y.w); g.strokeStyle = y.s === 0 ? '#d9b36a' : y.s < 3 ? '#b9b3a4' : y.ic ? '#c98f4a' : y.s > 6 ? '#646b6e' : '#7f8587'; g.stroke(); }
    return c;
  }
  _sayac() { $('bulunan').textContent = `${this.bulunan.size} / ${this.yer.length} yer keşfedildi`; }
  guncelle(dt, p, yon, arac, a, saat) {
    const g = this.m, S = g.canvas.width, R = S / 2, z = arac ? 0.9 : 1.5;
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, S, S); g.save(); g.beginPath(); g.arc(R, R, R, 0, 7); g.clip(); g.fillStyle = '#163a4a'; g.fillRect(0, 0, S, S);
    g.translate(R, R * 1.2); g.rotate(yon - Math.PI); g.scale(z, z); g.drawImage(this.H, 0, 0, this.H.width, this.H.height, (this.h.x0 - p.x), (this.h.z0 - p.z), this.H.width / OL, this.H.height / OL);
    for (const y of this.yer) { const dx = y.x - p.x, dz = y.z - p.z; if (Math.hypot(dx, dz) > 420) continue; g.fillStyle = this.bulunan.has(y.ad) ? '#f0b45c' : '#ffffff'; g.beginPath(); g.arc(dx, dz, 6 / z, 0, 7); g.fill(); }
    for (const k of this.iskele || []) { // vapur iskeleleri: uzaktaysa haritanın kenarında yönünü gösterir
      const dx = k.kara[0] - p.x, dz = k.kara[1] - p.z, d = Math.hypot(dx, dz); if (d > 500) continue; const q = Math.min(1, R * 0.7 / z / (d || 1)); g.save(); g.translate(dx * q, dz * q); g.rotate(Math.PI - yon); g.scale(1 / z, 1 / z); g.fillStyle = '#e08a12'; g.beginPath(); g.arc(0, 0, 12, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(-8, 1); g.lineTo(8, 1); g.lineTo(5, 6); g.lineTo(-5, 6); g.fill(); g.fillRect(-4.5, -3, 9, 3); g.fillRect(-1, -7, 3, 4); g.restore();
    }
    g.restore(); g.setTransform(1, 0, 0, 1, R, R * 1.2); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(0, -11); g.lineTo(8, 9); g.lineTo(0, 4); g.lineTo(-8, 9); g.fill();
    $('hizkutu').hidden = !arac; if (arac) { $('hiz').textContent = Math.round(Math.abs(a.hiz) * 3.6); $('vites').textContent = a.vites < 0 ? 'R' : a.vites; $('devir').style.transform = `scaleX(${a.devir.toFixed(3)})`; }
    this.t -= dt; if (this.t > 0) return; this.t = 0.3;
    const y = this.h.yolBul(p.x, p.z, 5, 7), ad = y?.y.ad || ''; if (ad && ad !== this.sokak) { this.sokak = ad; $('sokak').textContent = ad; $('sokak').classList.remove('gel'); void $('sokak').offsetWidth; $('sokak').classList.add('gel'); }
    const yk = this.yer.filter(q => Math.hypot(q.x - p.x, q.z - p.z) < q.r).sort((m, n) => Math.hypot(m.x - p.x, m.z - p.z) - Math.hypot(n.x - p.x, n.z - p.z))[0] || null;
    if (yk !== this.son) { this.son = yk; const k = $('yer'); k.classList.toggle('acik', !!yk); if (yk) { $('yer-ad').textContent = yk.ad; $('yer-yil').textContent = yk.yil; $('yer-metin').textContent = yk.metin; if (!this.bulunan.has(yk.ad)) { this.bulunan.add(yk.ad); localStorage.setItem('istanbul3d-yerler', JSON.stringify([...this.bulunan])); this._sayac(); } } }
  }
  ipucu(m) { const e = $('ipucu'); if (e.dataset.m === m) return; e.dataset.m = m; e.innerHTML = m; e.classList.toggle('acik', !!m); }
}
