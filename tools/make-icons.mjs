// Génère les icônes PNG (sans dépendance) : cadran crème, aiguille orange, fond sombre.
import { writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
const crcT = new Uint32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc = (b) => { let c = 0xffffffff; for (const x of b) c = crcT[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const chunk = (t, d) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t), d]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([l, td, c]); };
function png(S, maskable) {
  const raw = Buffer.alloc((S * 4 + 1) * S);
  const cx = S / 2, R = S * (maskable ? 0.33 : 0.40);
  for (let y = 0; y < S; y++) {
    raw[y * (S * 4 + 1)] = 0;
    for (let x = 0; x < S; x++) {
      const dx = x + 0.5 - cx, dy = y + 0.5 - cx, d = Math.hypot(dx, dy);
      let c = [0x1d, 0x1a, 0x16, 255];
      if (d < R + S * 0.035) c = [0x8f, 0x8b, 0x83, 255];
      if (d < R) c = [0xef, 0xe5, 0xcc, 255];
      const a = Math.atan2(dy, dx);
      if (d > R * 0.72 && d < R * 0.82 && Math.abs(((a * 180 / Math.PI) + 360) % 15 - 7.5) > 6) c = [0x1e, 0x18, 0x10, 255];
      // aiguille vers le haut-gauche
      const t = (-dx - dy) / Math.SQRT2, n = (dx - dy) / Math.SQRT2;
      if (t > -R * 0.1 && t < R * 0.75 && Math.abs(n) < S * 0.022) c = [0xe2, 0x61, 0x1e, 255];
      if (d < S * 0.05) c = [0x1e, 0x18, 0x10, 255];
      const o = y * (S * 4 + 1) + 1 + x * 4; raw[o] = c[0]; raw[o + 1] = c[1]; raw[o + 2] = c[2]; raw[o + 3] = c[3];
    }
  }
  const ih = Buffer.alloc(13); ih.writeUInt32BE(S, 0); ih.writeUInt32BE(S, 4); ih[8] = 8; ih[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ih), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}
writeFileSync('icons/icon-192.png', png(192));
writeFileSync('icons/icon-512.png', png(512));
writeFileSync('icons/maskable-512.png', png(512, true));
console.log('icônes générées');
