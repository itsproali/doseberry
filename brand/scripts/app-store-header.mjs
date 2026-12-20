// App Store product page header (3840 × 1646, PNG without alpha). Apple crops the sides on
// narrow screens, so the logo and phrase stay inside its safe area (1646 × 661 at 1097, 493).
//   node app-store-header.mjs ../..
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import opentype from 'opentype.js';

const ROOT = process.argv[2];
const BRAND = path.join(ROOT, 'brand');
const OUT = path.join(BRAND, 'store/ios/header.png');
const W = 3840;
const H = 1646;
const SAFE = { x: 1097, y: 493, w: 1646, h: 661 };

const fontFile = new URL(
  './node_modules/@fontsource/sora/files/sora-latin-700-normal.woff',
  import.meta.url,
);
const b = fs.readFileSync(fontFile);
const sora700 = opentype.parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));

const centered = (str, y, size) => {
  const width = sora700.getAdvanceWidth(str, size);
  if (width > SAFE.w) throw new Error(`"${str}" is wider than the safe area`);
  const d = sora700.getPath(str, W / 2 - width / 2, y, size).toPathData(2);
  return `<path d="${d}" fill="#FFFFFF"/>`;
};

// Logo row: the colour mark on a white tile, then the white wordmark.
const TILE = 250;
const GAP = 48;
const mark = await sharp(path.join(BRAND, 'png/mark.png')).resize(218).toBuffer();
const word = await sharp(path.join(BRAND, 'png/wordmark-white.png'))
  .resize({ height: 200 })
  .toBuffer({ resolveWithObject: true });
const rowX = Math.round((W - TILE - GAP - word.info.width) / 2);
const rowY = SAFE.y + 10;

const paw = (x, y, s, r, o) =>
  `<g transform="translate(${x} ${y}) rotate(${r}) scale(${s})" fill="#FFFFFF" fill-opacity="${o}">
    <ellipse cx="-62" cy="-30" rx="24" ry="33" transform="rotate(-24 -62 -30)"/>
    <ellipse cx="-23" cy="-72" rx="25" ry="36"/><ellipse cx="29" cy="-72" rx="25" ry="36"/>
    <ellipse cx="68" cy="-30" rx="24" ry="33" transform="rotate(24 68 -30)"/>
    <path d="M3-18c36 0 66 40 66 70 0 26-22 34-40 30-18-4-34-4-52 0-18 4-40-4-40-30 0-30 30-70 66-70z"/>
  </g>`;

const svg = `<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#FF5C8D"/><stop offset=".5" stop-color="#E02F6B"/><stop offset="1" stop-color="#7B34E8"/>
    </linearGradient>
    <radialGradient id="hi" cx=".15" cy="0" r=".7">
      <stop offset="0" stop-color="#FFFFFF" stop-opacity=".28"/><stop offset="1" stop-color="#FFFFFF" stop-opacity="0"/>
    </radialGradient>
    <filter id="s" x="-50%" y="-50%" width="200%" height="200%">
      <feDropShadow dx="0" dy="22" stdDeviation="30" flood-color="#5A0F3A" flood-opacity=".35"/>
    </filter>
  </defs>
  <rect width="${W}" height="${H}" fill="url(#g)"/>
  <rect width="${W}" height="${H}" fill="url(#hi)"/>
  ${paw(430, 520, 2.5, -20, 0.14)}${paw(800, 1200, 1.7, 16, 0.1)}${paw(250, 1400, 1.2, -8, 0.1)}
  ${paw(3420, 1130, 2.5, 20, 0.14)}${paw(3040, 420, 1.7, -14, 0.1)}${paw(3600, 300, 1.2, 10, 0.1)}
  <rect x="${rowX}" y="${rowY}" width="${TILE}" height="${TILE}" rx="66" fill="#FFFFFF" filter="url(#s)"/>
  ${centered('Pet medication reminders', 950, 116)}
  ${centered('for the whole household', 1104, 116)}
</svg>`;

await sharp(Buffer.from(svg))
  .composite([
    { input: mark, left: rowX + 16, top: rowY + 16 },
    { input: word.data, left: rowX + TILE + GAP, top: rowY + 25 },
  ])
  .png()
  .toBuffer()
  .then((buf) => sharp(buf).flatten({ background: '#E02F6B' }).removeAlpha().png().toFile(OUT));
console.log('wrote', path.relative(ROOT, OUT));
