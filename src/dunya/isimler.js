// Haritadaki gerçek adlar: hangi ad hangi binanın hangi duvarına yazılacak, yazılar nasıl çizilecek.
import * as THREE from 'three/webgpu';

const ZEMIN = ['#a3201c', '#17324f', '#1d1d1f', '#e9e5da', '#1f5134', '#f0c419', '#5a2f1b', '#efefef', '#7a1420', '#23364a', '#f2efe6', '#c4571b', '#2b2b2b', '#0f4c4a'];
const acikMi = z => parseInt(z.slice(1, 3), 16) + parseInt(z.slice(3, 5), 16) > 330;
export const karma = s => { let h = 7; for (let i = 0; i < s.length; i++) h = Math.imul(h, 31) + s.charCodeAt(i) >>> 0; return h; };
const buyuk = s => s.toLocaleUpperCase('tr');

// Yazılar bellekte değil, yakına gelince çizilir. tur: 0 dükkân tabelası, 1 çıkma tabela, 2 bina levhası, 3 taş kitabe, 4 yalnız harf
export class YaziAtlas {
  constructor(sx, sy, w, h) { Object.assign(this, { sx, sy, w, h, n: sx * sy }); const c = this.c = document.createElement('canvas'); c.width = sx * w; c.height = sy * h; this.x = c.getContext('2d'); this.t = new THREE.CanvasTexture(c); this.t.colorSpace = THREE.SRGBColorSpace; this.t.anisotropy = 8; this.yer = new Map(); this.bos = Array.from({ length: this.n }, (_, i) => i); }
  // istek: uzaklığa göre sıralı [anahtar, tur, ad][]
  sec(istek) {
    const al = new Map(); for (const [k, tur, ad] of istek) { if (al.size >= this.n) break; if (!al.has(k)) al.set(k, [tur, ad]); }
    for (const [k, n] of this.yer) if (!al.has(k)) { this.yer.delete(k); this.bos.push(n); }
    let yeni = 0; for (const [k, [tur, ad]] of al) if (!this.yer.has(k)) { const n = this.bos.pop(); this.yer.set(k, n); this._ciz(n, tur, ad); yeni++; } if (yeni) this.t.needsUpdate = true; return yeni;
  }
  _ciz(n, tur, ad) {
    const { x, w, h } = this, X = (n % this.sx) * w, Y = Math.floor(n / this.sx) * h, k = karma(ad); x.save(); x.beginPath(); x.rect(X, Y, w, h); x.clip(); x.clearRect(X, Y, w, h); x.translate(X, Y); x.textAlign = 'center'; x.textBaseline = 'middle';
    const yaz = (s, ox, oy, b, en, ag = 650) => { x.font = `${ag} ${b}px "Archivo Variable", Arial`; const g = x.measureText(s).width; if (g > en) { x.font = `${ag} ${Math.max(b * 0.55, b * en / g)}px "Archivo Variable", Arial`; } x.fillText(s, ox, oy, en); };
    const bol = s => { const p = s.split(' '); let en = null, eb = 1e9; for (let i = 1; i < p.length; i++) { const a = p.slice(0, i).join(' '), b = p.slice(i).join(' '), m = Math.max(a.length, b.length); if (m < eb) { eb = m; en = [a, b]; } } return en || [s]; };
    const satir = (s, en, esik) => s.length > esik && s.includes(' ') ? bol(s) : [s];
    if (tur === 0) {
      const z = ZEMIN[k % ZEMIN.length], ac = acikMi(z); x.fillStyle = z; x.fillRect(0, 0, w, h); x.fillStyle = 'rgba(0,0,0,.14)'; x.fillRect(0, h * 0.9, w, h * 0.1); if (k % 3 === 0) { x.strokeStyle = ac ? 'rgba(0,0,0,.35)' : 'rgba(255,255,255,.4)'; x.lineWidth = 3; x.strokeRect(8, 8, w - 16, h - 16); }
      x.fillStyle = ac ? (k % 2 ? '#a11d1a' : '#1c2430') : k % 4 ? '#f8f3e6' : '#f3c74a'; const s = satir(k % 5 < 3 ? buyuk(ad) : ad, w, 22), b = s.length > 1 ? h * 0.36 : h * 0.56; s.forEach((q, i) => yaz(q, w / 2, h * (s.length > 1 ? 0.3 + i * 0.4 : 0.5), b, w - 34, 600 + (k % 3) * 60));
    } else if (tur === 1) { // çıkma tabela 0,95 x 0,62 m: yazı enine sıkışacağı için önce genişletilir
      const z = ZEMIN[(k >>> 3) % ZEMIN.length], ac = acikMi(z), q = (w / h) / (0.95 / 0.62); x.fillStyle = z; x.fillRect(0, 0, w, h); x.scale(q, 1); x.fillStyle = ac ? '#1c2430' : '#f8f3e6'; const s = satir(ad, 0, 9); s.forEach((p, i) => yaz(p, w / 2 / q, h * (s.length > 1 ? 0.3 + i * 0.4 : 0.5), h * 0.34, w / q - 12));
    } else if (tur === 2 || tur === 3) {
      const tas = tur === 3, z = tas ? '#1c3b31' : ['#16181b', '#f1eee6', '#5b1218', '#14304a', '#3a2a1e'][k % 5], ac = acikMi(z); x.fillStyle = z; x.fillRect(0, 0, w, h); x.strokeStyle = tas || !ac ? '#c9a650' : '#30343a'; x.lineWidth = tas ? 7 : 3; x.strokeRect(9, 9, w - 18, h - 18); x.fillStyle = tas ? '#e6c56a' : ac ? '#23272d' : '#efe3c2'; const s = satir(buyuk(ad), w, 26); s.forEach((q, i) => yaz(q, w / 2, h * (s.length > 1 ? 0.31 + i * 0.38 : 0.51), h * (s.length > 1 ? 0.34 : 0.5), w - 60, 620));
    } else { x.fillStyle = ['#e9e6dd', '#d9b04a', '#e9e6dd', '#c23a2a'][k % 4]; yaz(buyuk(ad), w / 2, h * 0.52, h * 0.82, w - 8, 720); }
    x.restore();
  }
}

// Kurum sayılan binalar: çatıda ya da cephede büyük harf
const KURUM = /üniversite|fakülte|hastane|otel|hotel|müze|museum|lise|okul|koleji|banka|belediye|valili|konsolos|iskele|terminal|postane|kütüphane|tiyatro|sahne|merkezi|odakule|garı|palace|palas|hilton|kampüs|enstitü/i;

export function adlariDagit(h, iz) {
  const H = 14, kn = new Map(), son = new Map(); // bina no -> { duvar: Map(i -> [[u, ad]]), levha }
  const kayit = no => son.get(no) || son.set(no, { duvar: new Map(), levha: null }).get(no);
  h.binalar.forEach((b, no) => { b.no = no; const q = []; for (let i = b.p.length - 2; i >= 0; i -= 2) q.push([b.p[i], b.p[i + 1]]); b.q = q; q.forEach((a, i) => { const c = q[(i + 1) % q.length], L = Math.hypot(c[0] - a[0], c[1] - a[1]); if (L < 2.3) return; const e = { b, i, a, L, X: (c[0] - a[0]) / L, Z: (c[1] - a[1]) / L }; for (let u = Math.floor(Math.min(a[0], c[0]) / H); u <= Math.max(a[0], c[0]) / H; u++) for (let v = Math.floor(Math.min(a[1], c[1]) / H); v <= Math.max(a[1], c[1]) / H; v++) { const k = u * 100003 + v; (kn.get(k) || kn.set(k, []).get(k)).push(e); } }); });
  // duvarın önü açık mı, sokağa mı bakıyor (küçük sayı iyi)
  const ceza = e => { if (e.c === undefined) { const x = e.a[0] + e.X * e.L / 2, z = e.a[1] + e.Z * e.L / 2, N = d => [x - e.Z * d, z + e.X * d]; e.c = iz(...N(0.7), e.b.no) ? 60 : (iz(...N(3), e.b.no) ? 6 : 0) + (h.yolBul(...N(3.5), 5, 8) ? 0 : 7); } return e.c; };
  const yakin = (x, z, no, R = 13) => { let en = null, ed = 40; const gor = new Set(); for (let u = Math.floor((x - R) / H); u <= (x + R) / H; u++) for (let v = Math.floor((z - R) / H); v <= (z + R) / H; v++) for (const e of kn.get(u * 100003 + v) || []) { if (gor.has(e) || (no !== undefined && e.b.no !== no)) continue; gor.add(e); const u0 = Math.max(0, Math.min(e.L, (x - e.a[0]) * e.X + (z - e.a[1]) * e.Z)), d = Math.hypot(e.a[0] + e.X * u0 - x, e.a[1] + e.Z * u0 - z) + ceza(e); if (d < ed) { ed = d; en = [e, u0]; } } return en; };
  const yuzu = b => { let en = null, es = -1; for (let i = 0; i < b.q.length; i++) { const a = b.q[i], c = b.q[(i + 1) % b.q.length], L = Math.hypot(c[0] - a[0], c[1] - a[1]); if (L < 2.3) continue; const e = { b, i, a, L, X: (c[0] - a[0]) / L, Z: (c[1] - a[1]) / L }, s = Math.min(L, 40) / (1 + ceza(e) * 0.6); if (s > es) { es = s; en = e; } } return en; };
  const carsi = [];
  for (const [x, z, tip, ad, tur] of h.isimler) {
    if (h.carsi && h.carsida(x, z)) { carsi.push([x, z, ad, tur]); continue; }
    const ic = iz(x, z, -1); if (ic && ic.ad && (ic.ad === ad || ad.includes(ic.ad) || ic.ad.includes(ad))) continue;
    if (tip === 3 && ic) { if (!ic.ad) { ic.ad = ad; ic.kurum = KURUM.test(ad) || /university|hospital|museum|townhall|theatre/.test(tur); continue; } if (tur === 'place_of_worship') continue; }
    if (tip === 3 && !ic && tur !== 'bank') continue; const s = yakin(x, z, ic?.no) || (ic ? yakin(x, z, undefined, 9) : null); if (!s || s[0].b.t === 1 || s[0].b.t === 4) continue;
    const d = kayit(s[0].b.no).duvar; (d.get(s[0].i) || d.set(s[0].i, []).get(s[0].i)).push([s[1], ad]);
  }
  for (const b of h.binalar) if (b.ad && b.t !== 4) { const e = yuzu(b); if (!e) continue; kayit(b.no).levha = { i: e.i, ad: b.ad, kurum: b.kurum ?? KURUM.test(b.ad) }; }
  return { son, carsi };
}
