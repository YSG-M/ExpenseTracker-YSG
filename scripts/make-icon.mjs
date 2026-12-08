// Draws the app icon (acid-green wallet on charcoal) and writes public/icon-180.png and icon-512.png.
// Minimal PNG encoder, no dependencies (same encoder as the Reminder app). Run: npm run icons
import { writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';

const BG = [0x0f, 0x0f, 0x0f];
const FG = [0xc1, 0xe7, 0x04];

/** Inside a rounded rectangle (x0, y0)–(x1, y1) with corner radius r. */
function inRoundRect(x, y, [x0, y0, x1, y1, r]) {
  if (x < x0 || x > x1 || y < y0 || y > y1) return false;
  const cx = Math.min(Math.max(x, x0 + r), x1 - r);
  const cy = Math.min(Math.max(y, y0 + r), y1 - r);
  return Math.hypot(x - cx, y - cy) <= r;
}

function inWallet(x, y) {
  const card =
    inRoundRect(x, y, [0.27, 0.24, 0.66, 0.4, 0.04]) && !inRoundRect(x, y, [0.25, 0.33, 0.8, 0.4, 0]);
  const body = inRoundRect(x, y, [0.2, 0.33, 0.8, 0.76, 0.07]);
  const gap = inRoundRect(x, y, [0.2, 0.33, 0.8, 0.355, 0]); // thin line between card and body
  const clasp = inRoundRect(x, y, [0.58, 0.47, 0.86, 0.62, 0.05]);
  const hole = Math.hypot(x - 0.67, y - 0.545) <= 0.032;
  if (hole) return false;
  if (clasp) return !inRoundRect(x, y, [0.6, 0.49, 0.84, 0.6, 0.035]);
  return (card || body) && !gap;
}

function crcTable() {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
}
const CRC = crcTable();
function crc32(buf) {
  let c = 0xffffffff;
  for (const b of buf) c = CRC[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}

/** Share of the pixel covered by the glyph, 4×4 supersampled for smooth edges. */
function coverage(px, py, size) {
  const SS = 4;
  let hit = 0;
  for (let i = 0; i < SS * SS; i++) {
    if (inWallet((px + ((i % SS) + 0.5) / SS) / size, (py + (Math.floor(i / SS) + 0.5) / SS) / size)) hit++;
  }
  return hit / (SS * SS);
}

function png(size) {
  const raw = Buffer.alloc(size * (size * 3 + 1));
  for (let py = 0; py < size; py++) {
    raw[py * (size * 3 + 1)] = 0;
    for (let px = 0; px < size; px++) {
      const a = coverage(px, py, size);
      const o = py * (size * 3 + 1) + 1 + px * 3;
      for (let i = 0; i < 3; i++) raw[o + i] = Math.round(BG[i] * (1 - a) + FG[i] * a);
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8;
  ihdr[9] = 2;
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

for (const size of [180, 512]) {
  writeFileSync(new URL(`../public/icon-${size}.png`, import.meta.url), png(size));
  console.log(`public/icon-${size}.png`);
}
