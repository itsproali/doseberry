// Google Play feature graphic (1024 × 500): brand gradient, logo, tagline and the
// Today screen in a phone frame. Run after taking the Android screenshots:
//   node feature-graphic.mjs ../..
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import opentype from 'opentype.js';

const ROOT = process.argv[2];
const BRAND = path.join(ROOT, 'brand');
const OUT = path.join(BRAND, 'store/android/feature-graphic.png');
const SCREEN = path.join(BRAND, 'store/android/raw/01-today.png');

const W = 1024;
const H = 500;

const fontDir = new URL('./node_modules/@fontsource/sora/files', import.meta.url).pathname;
const loadFont = (weight) => {
  const b = fs.readFileSync(`${fontDir}/sora-latin-${weight}-normal.woff`);
  return opentype.parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));
};
const sora700 = loadFont(700);
const sora500 = loadFont(500);

const text = (font, str, x, y, size, fill, tracking = 0) => {
  const glyphs = font.stringToGlyphs(str);
  const scale = size / font.unitsPerEm;
  let cx = x;
  let d = '';
  glyphs.forEach((g, i) => {
    d += g.getPath(cx, y, size).toPathData(2);
    cx += g.advanceWidth * scale + tracking * size;
    if (i < glyphs.length - 1) cx += font.getKerningValue(g, glyphs[i + 1]) * scale;
  });
  return `<path d="${d}" fill="${fill}"/>`;
};

// Phone: the top of the Today screen, the frame running off the bottom edge.
const PHONE = { x: 650, y: 56, w: 300, r: 44, bezel: 10 };
const screenW = PHONE.w - PHONE.bezel * 2;
const screenH = H - PHONE.y - PHONE.bezel;
const screen = await sharp(SCREEN)
  .resize(screenW)
  .extract({ left: 0, top: 0, width: screenW, height: screenH })
  .composite([
    {
      input: Buffer.from(
        `<svg width="${screenW}" height="${screenH}"><rect width="${screenW}" height="${screenH + 60}" rx="${PHONE.r - PHONE.bezel}" fill="#fff"/></svg>`,
      ),
      blend: 'dest-in',
    },
  ])
  .png()
  .toBuffer();

// Logo: the colour mark on a white app-icon tile (the berry mark alone vanishes into the
// berry gradient), then the white wordmark.
const TILE = { x: 72, y: 84, size: 96, r: 26 };
const mark = await sharp(path.join(BRAND, 'png/mark.png')).resize(84).toBuffer();
const word = await sharp(path.join(BRAND, 'png/wordmark-white.png'))
  .resize({ height: 78 })
  .toBuffer();

const bg = `<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#FF5C8D"/><stop offset=".5" stop-color="#E02F6B"/><stop offset="1" stop-color="#7B34E8"/>
    </linearGradient>
    <radialGradient id="hi" cx=".15" cy="0" r=".7">
      <stop offset="0" stop-color="#FFFFFF" stop-opacity=".28"/><stop offset="1" stop-color="#FFFFFF" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="lo" cx="1" cy="1" r=".6">
      <stop offset="0" stop-color="#2A0F4A" stop-opacity=".45"/><stop offset="1" stop-color="#2A0F4A" stop-opacity="0"/>
    </radialGradient>
    <filter id="shadow" x="-30%" y="-30%" width="160%" height="160%">
      <feDropShadow dx="0" dy="18" stdDeviation="22" flood-color="#1A0630" flood-opacity=".5"/>
    </filter>
    <filter id="tileShadow" x="-100%" y="-100%" width="300%" height="300%">
      <feDropShadow dx="0" dy="10" stdDeviation="14" flood-color="#5A0F3A" flood-opacity=".35"/>
    </filter>
  </defs>
  <rect width="${W}" height="${H}" fill="url(#g)"/>
  <rect width="${W}" height="${H}" fill="url(#hi)"/>
  <rect width="${W}" height="${H}" fill="url(#lo)"/>
  <rect x="${TILE.x}" y="${TILE.y}" width="${TILE.size}" height="${TILE.size}" rx="${TILE.r}" fill="#FFFFFF" filter="url(#tileShadow)"/>
  <rect x="${PHONE.x}" y="${PHONE.y}" width="${PHONE.w}" height="${H}" rx="${PHONE.r}" fill="#0F0B16" filter="url(#shadow)"/>
  ${text(sora700, 'Pet medication reminders', 72, 262, 38, '#FFFFFF', -0.01)}
  ${text(sora700, 'for the whole household', 72, 312, 38, '#FFFFFF', -0.01)}
  ${text(sora500, 'Today · Pets · History · Household', 72, 372, 20, 'rgba(255,255,255,0.78)')}
</svg>`;

await sharp(Buffer.from(bg))
  .composite([
    { input: mark, left: TILE.x + 6, top: TILE.y + 6 },
    { input: word, left: TILE.x + TILE.size + 12, top: TILE.y + TILE.size / 2 - 39 },
    { input: screen, left: PHONE.x + PHONE.bezel, top: PHONE.y + PHONE.bezel },
  ])
  .png()
  .toBuffer()
  // Play rejects PNGs with an alpha channel.
  .then((buf) => sharp(buf).flatten({ background: '#E02F6B' }).removeAlpha().png().toFile(OUT));
console.log('wrote', path.relative(ROOT, OUT));
