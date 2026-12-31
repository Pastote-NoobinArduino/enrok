import fs from 'fs';
import path from 'path';
import zlib from 'zlib';

// CRC32 table for PNG encoding
const crcTable = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) {
    c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
  }
  crcTable[n] = c >>> 0;
}

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcInput = Buffer.concat([typeBuf, data]);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(crcInput), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function encodePng(width, height, rgba) {
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const rawRows = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y++) {
    const rowOffset = y * (width * 4 + 1);
    rawRows[rowOffset] = 0; // filter type None
    rgba.copy(rawRows, rowOffset + 1, y * width * 4, (y + 1) * width * 4);
  }

  const compressed = zlib.deflateSync(rawRows, { level: 9 });
  return Buffer.concat([
    sig,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', compressed),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

function pointInPolygon(px, py, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i][0], yi = poly[i][1];
    const xj = poly[j][0], yj = poly[j][1];
    const intersect = (yi > py) !== (yj > py) && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function renderIcon(size) {
  const rgba = Buffer.alloc(size * size * 4);
  const s = size / 128;

  // Crown polygon in 128x128 space
  const crownPoly = [
    [25, 86],
    [19, 43],
    [45, 59],
    [64, 30],
    [83, 59],
    [109, 43],
    [103, 86],
  ];

  // Supersample 2x2 for smooth anti-aliased edges
  const samples = [
    [0.25, 0.25],
    [0.75, 0.25],
    [0.25, 0.75],
    [0.75, 0.75],
  ];

  const radius = 29;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let rAcc = 0, gAcc = 0, bAcc = 0, aAcc = 0;

      for (const [ox, oy] of samples) {
        const ux = (x + ox) / s;
        const uy = (y + oy) / s;

        // Rounded rect SDF
        const cx = Math.max(radius, Math.min(128 - radius, ux));
        const cy = Math.max(radius, Math.min(128 - radius, uy));
        const distCorner = Math.hypot(ux - cx, uy - cy);
        if (distCorner > radius) continue;

        // Background gradient (Indigo #4F46E5 -> Violet #7C3AED -> Fuchsia #C026D3)
        const t = Math.min(1, Math.max(0, (ux + uy) / 256));
        let r, g, b;
        if (t < 0.55) {
          const k = t / 0.55;
          r = 79 + (124 - 79) * k;
          g = 70 + (58 - 70) * k;
          b = 229 + (237 - 229) * k;
        } else {
          const k = (t - 0.55) / 0.45;
          r = 124 + (192 - 124) * k;
          g = 58 + (38 - 58) * k;
          b = 237 + (211 - 237) * k;
        }

        // Subtle dark border inset
        if (distCorner > radius - 3 || ux < 3 || ux > 125 || uy < 3 || uy > 125) {
          r *= 0.85;
          g *= 0.85;
          b *= 0.92;
        }

        // Subtle checkerboard motif in lower background
        const cellX = Math.floor(ux / 32);
        const cellY = Math.floor(uy / 32);
        if ((cellX + cellY) % 2 === 0) {
          r = Math.min(255, r + 10);
          g = Math.min(255, g + 10);
          b = Math.min(255, b + 14);
        }

        // Golden Crown
        const inCrown = pointInPolygon(ux, uy, crownPoly);
        const inJewelCenter = Math.hypot(ux - 64, uy - 28) <= 6;
        const inJewelLeft = Math.hypot(ux - 19, uy - 41) <= 5.5;
        const inJewelRight = Math.hypot(ux - 109, uy - 41) <= 5.5;
        const inBase = ux >= 27 && ux <= 101 && uy >= 91 && uy <= 104;

        if (inCrown || inJewelCenter || inJewelLeft || inJewelRight) {
          const kt = Math.min(1, Math.max(0, (uy - 24) / 64));
          r = 254 + (245 - 254) * kt;
          g = 240 + (158 - 240) * kt;
          b = 138 + (11 - 138) * kt;
        } else if (inBase) {
          r = 248;
          g = 250;
          b = 252;
        }

        rAcc += r;
        gAcc += g;
        bAcc += b;
        aAcc += 255;
      }

      const idx = (y * size + x) * 4;
      if (aAcc > 0) {
        rgba[idx] = Math.round(rAcc / 4);
        rgba[idx + 1] = Math.round(gAcc / 4);
        rgba[idx + 2] = Math.round(bAcc / 4);
        rgba[idx + 3] = Math.round(aAcc / 4);
      }
    }
  }

  return encodePng(size, size, rgba);
}

function createIcoFromPngs(pngEntries) {
  // ICONDIR header (6 bytes) + N * ICONDIRENTRY (16 bytes) + raw PNG buffers
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0); // reserved
  header.writeUInt16LE(1, 2); // type 1 = ICO
  header.writeUInt16LE(pngEntries.length, 4);

  let offset = 6 + pngEntries.length * 16;
  const dirBuffers = [];
  const dataBuffers = [];

  for (const { size, buffer } of pngEntries) {
    const entry = Buffer.alloc(16);
    entry[0] = size >= 256 ? 0 : size;
    entry[1] = size >= 256 ? 0 : size;
    entry[2] = 0;
    entry[3] = 0;
    entry.writeUInt16LE(1, 4); // planes
    entry.writeUInt16LE(32, 6); // bpp
    entry.writeUInt32LE(buffer.length, 8);
    entry.writeUInt32LE(offset, 12);
    offset += buffer.length;
    dirBuffers.push(entry);
    dataBuffers.push(buffer);
  }

  return Buffer.concat([header, ...dirBuffers, ...dataBuffers]);
}

const buildDir = path.resolve('build');
fs.mkdirSync(buildDir, { recursive: true });

const png256 = renderIcon(256);
const png64 = renderIcon(64);
const png32 = renderIcon(32);
const png16 = renderIcon(16);

fs.writeFileSync(path.join(buildDir, 'icon.png'), png256);
fs.writeFileSync(
  path.join(buildDir, 'icon.ico'),
  createIcoFromPngs([
    { size: 256, buffer: png256 },
    { size: 64, buffer: png64 },
    { size: 32, buffer: png32 },
    { size: 16, buffer: png16 },
  ])
);

console.log('Generated build/icon.png (256x256) and build/icon.ico (multi-size)');
