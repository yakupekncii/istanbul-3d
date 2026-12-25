// Radiance .hdr gökyüzünün üst yarısını sıkıştırılmış 8 bit renge çevirir, güneşin yerini bulur.
// Kullanım: node araclar/gok-hazirla.mjs <dosya.hdr> <çıkış.rgb>
import fs from 'node:fs';
const [, , yol, cikis] = process.argv, b = fs.readFileSync(yol); let o = b.indexOf('\n\n') + 2; const j = b.indexOf(10, o), [, H0, , W0] = b.toString('latin1', o, j).split(' '), W = +W0, H = +H0 / 2; o = j + 1;
const R = new Float32Array(W * H * 3), sat = new Uint8Array(W * 4), us = Float32Array.from({ length: 256 }, (_, e) => 2 ** (e - 136));
for (let y = 0; y < H; y++) {
  o += 4; for (let c = 0; c < 4; c++) for (let x = 0; x < W;) { let n = b[o++]; if (n > 128) { n -= 128; sat.fill(b[o++], c * W + x, c * W + x + n); } else { sat.set(b.subarray(o, o + n), c * W + x); o += n; } x += n; }
  for (let x = 0; x < W; x++) { const f = us[sat[3 * W + x]], k = (y * W + x) * 3; R[k] = sat[x] * f; R[k + 1] = sat[W + x] * f; R[k + 2] = sat[2 * W + x] * f; }
}
const L = i => R[i * 3] * 0.2126 + R[i * 3 + 1] * 0.7152 + R[i * 3 + 2] * 0.0722; let tepe = 0; for (let i = 0; i < W * H; i++) tepe = Math.max(tepe, L(i));
let s = 0, c = 0, sy = 0, w = 0; for (let i = 0; i < W * H; i++) { const l = L(i); if (l < tepe * 0.5) continue; const a = (i % W + 0.5) / W * 2 * Math.PI; s += Math.sin(a) * l; c += Math.cos(a) * l; sy += Math.floor(i / W) * l; w += l; }
const orn = Float32Array.from({ length: 40000 }, (_, i) => L((i * 7919) % (W * H))).sort(), kes = orn[39600] * 1.6, ort = [0, 0, 0]; let t = 0;
for (let y = 0; y < H; y++) { const k = Math.sin((y + 0.5) / H * Math.PI / 2); for (let x = 0; x < W; x += 4) { t += k; for (let q = 0; q < 3; q++) ort[q] += Math.min(kes, R[(y * W + x) * 3 + q]) * k; } }
const m = ort.map(v => v / t), lm = m[0] * 0.2126 + m[1] * 0.7152 + m[2] * 0.0722, M = lm * 5, B = Buffer.alloc(W * H * 3); for (let i = 0; i < B.length; i++) B[i] = Math.min(1, R[i] / M) ** (1 / 2.2) * 255 + 0.5;
fs.writeFileSync(cikis, B); console.log(JSON.stringify({ W, H, gunesU: +((Math.atan2(s, c) / 2 / Math.PI + 1) % 1).toFixed(4), yuk: +(90 - sy / w / H * 90).toFixed(1), tepe: Math.round(tepe / lm), ton: m.map(v => +(v / lm).toFixed(2)) }));
