// Generates the Doseberry brand kit: SVG logos (text outlined) + PNG app assets.
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import opentype from 'opentype.js';

const ROOT = process.argv[2];
const BRAND = path.join(ROOT, 'brand');
const MOBILE = path.join(ROOT, 'apps/mobile/assets');
fs.mkdirSync(path.join(BRAND, 'svg'), { recursive: true });
fs.mkdirSync(path.join(BRAND, 'png'), { recursive: true });

const C = {
  ink: '#120E1A',
  white: '#FFFFFF',
  paper: '#FFF7FA',
  night: '#0F0B16',
  muted: '#6E6478',
  mutedDark: '#A99FB4',
};

const fontDir = new URL('./node_modules/@fontsource/sora/files', import.meta.url).pathname;
const fontBytes = fs.readFileSync(`${fontDir}/sora-latin-600-normal.woff`);
const sora600 = opentype.parse(
  fontBytes.buffer.slice(fontBytes.byteOffset, fontBytes.byteOffset + fontBytes.byteLength),
);
const sora500 = sora600;

/** Outline text to a path; returns { d, x1, y1, x2, y2 }. tracking in em. */
function textPath(font, text, size, tracking = 0) {
  const p = new opentype.Path();
  let x = 0;
  const glyphs = font.stringToGlyphs(text);
  const scale = size / font.unitsPerEm;
  glyphs.forEach((g, i) => {
    p.extend(g.getPath(x, 0, size));
    x += g.advanceWidth * scale + tracking * size;
    if (i < glyphs.length - 1) x += font.getKerningValue(g, glyphs[i + 1]) * scale;
  });
  const bb = p.getBoundingBox();
  return { d: p.toPathData(2), ...bb };
}

// ---------- Mark geometry (256 × 256 grid) ----------
const BODY =
  'M128 64C181 64 220 101 220 150C220 195 176 226 128 242C80 226 36 195 36 150C36 101 75 64 128 64Z';
const circle = (cx, cy, r) =>
  `M${cx - r} ${cy}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;
const PAW = [
  'M128 156C147 156 163 172 163 189C163 203 151 208 141 206C135 205 132 201 128 201C124 201 121 205 115 206C105 208 93 203 93 189C93 172 109 156 128 156Z',
  circle(92, 146, 12.5),
  circle(112, 124, 12.5),
  circle(144, 124, 12.5),
  circle(164, 146, 12.5),
].join('');
const LEAF_L = 'M126 58C112 38 88 31 64 38C75 59 100 66 126 58Z';
const LEAF_R = 'M130 58C139 32 163 18 194 20C190 49 162 64 130 58Z';
const MARK_BOX = { x: 36, y: 18, w: 184, h: 224 }; // visual bounds

const defs = (id) => `
  <linearGradient id="${id}-berry" x1="0.15" y1="0" x2="0.85" y2="1">
    <stop offset="0" stop-color="#FF6A95"/>
    <stop offset="0.55" stop-color="#E8346E"/>
    <stop offset="1" stop-color="#8E3CF5"/>
  </linearGradient>
  <linearGradient id="${id}-leaf" x1="0" y1="1" x2="1" y2="0">
    <stop offset="0" stop-color="#12B886"/>
    <stop offset="1" stop-color="#5CEBB8"/>
  </linearGradient>
  <linearGradient id="${id}-shine" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#FFFFFF" stop-opacity=".55"/>
    <stop offset="1" stop-color="#FFFFFF" stop-opacity="0"/>
  </linearGradient>`;

/**
 * mode: 'color' | 'color-solid' | solid color string. Paw is a true cut-out, except in
 * 'color-solid', which fills it white so it reads the same on light and dark grounds (app).
 */
function markGroup(mode, id = 'm') {
  if (mode === 'color' || mode === 'color-solid') {
    return `<g>${mode === 'color-solid' ? `\n    <path d="${PAW}" fill="#FFFFFF"/>` : ''}
    <path d="${BODY}${PAW}" fill-rule="evenodd" fill="url(#${id}-berry)"/>
    <path d="M70 112C80 88 102 76 126 75" fill="none" stroke="url(#${id}-shine)" stroke-width="7" stroke-linecap="round"/>
    <path d="${LEAF_L}" fill="url(#${id}-leaf)"/>
    <path d="${LEAF_R}" fill="url(#${id}-leaf)"/>
  </g>`;
  }
  return `<g fill="${mode}">
    <path d="${BODY}${PAW}" fill-rule="evenodd"/>
    <path d="${LEAF_L}"/><path d="${LEAF_R}"/>
  </g>`;
}

const svg = (w, h, body, title = 'Doseberry') =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img"><title>${title}</title>${body}</svg>\n`;

/** Place the mark so its visual box is `size` tall at (x, y). */
function placeMark(mode, x, y, size, id = 'm') {
  const s = size / MARK_BOX.h;
  return `<g transform="translate(${x - MARK_BOX.x * s} ${y - MARK_BOX.y * s}) scale(${s})">${markGroup(mode, id)}</g>`;
}

const WORD = textPath(sora600, 'Doseberry', 200, -0.025);
const TAG = textPath(sora500, 'PET MEDICATION REMINDERS', 44, 0.16);

function wordAt(x, y, h, fill) {
  // y = top of x-height box ignoring ascenders; we normalise by full bbox height.
  const s = h / (WORD.y2 - WORD.y1);
  return {
    el: `<path transform="translate(${x - WORD.x1 * s} ${y - WORD.y1 * s}) scale(${s})" d="${WORD.d}" fill="${fill}"/>`,
    w: (WORD.x2 - WORD.x1) * s,
  };
}
function tagAt(x, y, w, fill) {
  const s = w / (TAG.x2 - TAG.x1);
  return {
    el: `<path transform="translate(${x - TAG.x1 * s} ${y - TAG.y1 * s}) scale(${s})" d="${TAG.d}" fill="${fill}"/>`,
    h: (TAG.y2 - TAG.y1) * s,
  };
}

const out = {};
const put = (name, content) => {
  out[name] = content;
  fs.writeFileSync(path.join(BRAND, 'svg', name), content);
};

// ---- Mark ----
const markSquare = (mode, bg) => {
  const pad = 32;
  const size = 256;
  const inner = size - pad * 2;
  const w = (MARK_BOX.w / MARK_BOX.h) * inner;
  return svg(
    size,
    size,
    `<defs>${defs('m')}</defs>${bg ? `<rect width="256" height="256" fill="${bg}"/>` : ''}${placeMark(mode, (size - w) / 2, pad, inner)}`,
  );
};
put('mark.svg', markSquare('color'));
put('mark-ink.svg', markSquare(C.ink));
put('mark-white.svg', markSquare(C.white));
put('mark-solid.svg', markSquare('color-solid'));

// ---- Wordmark ----
function wordmark(fill) {
  const h = 120;
  const pad = 24;
  const wm = wordAt(pad, pad, h, fill);
  return svg(Math.ceil(wm.w + pad * 2), h + pad * 2, wm.el);
}
put('wordmark.svg', wordmark(C.ink));
put('wordmark-white.svg', wordmark(C.white));

// ---- Horizontal lockup ----
function horizontal(markMode, textFill, tagFill) {
  const pad = 40;
  const mh = 200;
  const mw = (MARK_BOX.w / MARK_BOX.h) * mh;
  const gap = 44;
  const wh = 96;
  const tx = pad + mw + gap;
  const wordTop = tagFill ? pad + mh / 2 - wh / 2 - 26 : pad + mh / 2 - wh / 2 + 8;
  const wm = wordAt(tx, wordTop, wh, textFill);
  let tagEl = '';
  if (tagFill) {
    const t = tagAt(tx + 4, wordTop + wh + 30, wm.w - 8, tagFill);
    tagEl = t.el;
  }
  const w = Math.ceil(tx + wm.w + pad);
  return svg(
    w,
    mh + pad * 2,
    `<defs>${defs('m')}</defs>${placeMark(markMode, pad, pad, mh)}${wm.el}${tagEl}`,
  );
}
put('logo-horizontal.svg', horizontal('color', C.ink));
put('logo-horizontal-white.svg', horizontal('color', C.white));
put('logo-horizontal-white-solid.svg', horizontal('color-solid', C.white));
put('logo-horizontal-ink.svg', horizontal(C.ink, C.ink));
put('logo-horizontal-mono-white.svg', horizontal(C.white, C.white));
put('logo-tagline.svg', horizontal('color', C.ink, C.muted));
put('logo-tagline-white.svg', horizontal('color', C.white, C.mutedDark));

// ---- Stacked lockup ----
function stacked(markMode, textFill) {
  const pad = 48;
  const mh = 240;
  const wh = 88;
  const gap = 36;
  const probe = wordAt(0, 0, wh, textFill);
  const mw = (MARK_BOX.w / MARK_BOX.h) * mh;
  const w = Math.ceil(Math.max(probe.w, mw) + pad * 2);
  const wm = wordAt((w - probe.w) / 2, pad + mh + gap, wh, textFill);
  return svg(
    w,
    Math.ceil(pad + mh + gap + wh + pad),
    `<defs>${defs('m')}</defs>${placeMark(markMode, (w - mw) / 2, pad, mh)}${wm.el}`,
  );
}
put('logo-stacked.svg', stacked('color', C.ink));
put('logo-stacked-white.svg', stacked('color', C.white));

// ---- App icons (1024, full-bleed; platforms apply their own mask) ----
const ICON_BG_BERRY = `<linearGradient id="bg-berry" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="#FF5C8D"/><stop offset=".5" stop-color="#E02F6B"/><stop offset="1" stop-color="#7B34E8"/></linearGradient>
  <radialGradient id="bg-glow" cx=".28" cy=".18" r=".7">
    <stop offset="0" stop-color="#FFFFFF" stop-opacity=".28"/><stop offset="1" stop-color="#FFFFFF" stop-opacity="0"/></radialGradient>`;
const ICON_BG_NIGHT = `<linearGradient id="bg-night" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="#241A33"/><stop offset="1" stop-color="#0B0810"/></linearGradient>
  <radialGradient id="bg-nglow" cx=".5" cy=".55" r=".55">
    <stop offset="0" stop-color="#E8346E" stop-opacity=".35"/><stop offset="1" stop-color="#E8346E" stop-opacity="0"/></radialGradient>`;

function icon(kind, markScale = 0.58) {
  const S = 1024;
  const mh = S * markScale;
  const mw = (MARK_BOX.w / MARK_BOX.h) * mh;
  const x = (S - mw) / 2;
  const y = (S - mh) / 2 + S * 0.01;
  let bg = '';
  let mark = '';
  if (kind === 'berry') {
    bg = `<rect width="${S}" height="${S}" fill="url(#bg-berry)"/><rect width="${S}" height="${S}" fill="url(#bg-glow)"/>`;
    mark = placeMark(C.white, x, y, mh);
  } else if (kind === 'night') {
    bg = `<rect width="${S}" height="${S}" fill="url(#bg-night)"/><rect width="${S}" height="${S}" fill="url(#bg-nglow)"/>`;
    mark = placeMark('color', x, y, mh);
  } else if (kind === 'paper') {
    bg = `<rect width="${S}" height="${S}" fill="${C.paper}"/>`;
    mark = placeMark('color', x, y, mh);
  } else if (kind === 'bg-berry') {
    bg = `<rect width="${S}" height="${S}" fill="url(#bg-berry)"/><rect width="${S}" height="${S}" fill="url(#bg-glow)"/>`;
  } else {
    mark = placeMark(kind, x, y, mh); // transparent foreground in a solid colour
  }
  return svg(S, S, `<defs>${defs('m')}${ICON_BG_BERRY}${ICON_BG_NIGHT}</defs>${bg}${mark}`);
}
put('app-icon.svg', icon('berry'));
put('app-icon-dark.svg', icon('night'));
put('app-icon-light.svg', icon('paper'));

// Favicon: rounded tile so it reads in browser tabs.
put(
  'favicon.svg',
  svg(
    256,
    256,
    `<defs>${defs('m')}${ICON_BG_BERRY}</defs><rect width="256" height="256" rx="64" fill="url(#bg-berry)"/>${placeMark(C.white, (256 - (MARK_BOX.w / MARK_BOX.h) * 172) / 2, 42, 172)}`,
  ),
);

// iOS Icon Composer layer: white glyph on transparent, full 1024 canvas.
const iosGlyph = icon(C.white, 0.6);

// ---------- Rasterise ----------
const png = (svgStr, file, w, h = w) =>
  sharp(Buffer.from(svgStr), { density: 300 }).resize(w, h).png().toFile(file);

const pngs = [
  ['logo-horizontal.svg', 1600],
  ['logo-horizontal-white.svg', 1600],
  ['logo-horizontal-white-solid.svg', 1600],
  ['logo-tagline.svg', 1600],
  ['logo-tagline-white.svg', 1600],
  ['logo-stacked.svg', 1000],
  ['logo-stacked-white.svg', 1000],
  ['mark.svg', 1024],
  ['mark-ink.svg', 1024],
  ['mark-white.svg', 1024],
  ['mark-solid.svg', 1024],
  ['wordmark.svg', 1400],
  ['wordmark-white.svg', 1400],
  ['app-icon.svg', 1024],
  ['app-icon-dark.svg', 1024],
  ['app-icon-light.svg', 1024],
];
for (const [name, w] of pngs) {
  const meta = out[name].match(/viewBox="0 0 (\d+(?:\.\d+)?) (\d+(?:\.\d+)?)"/);
  const h = Math.round((w * Number(meta[2])) / Number(meta[1]));
  await png(out[name], path.join(BRAND, 'png', name.replace('.svg', '.png')), w, h);
}

// App assets
await png(out['app-icon.svg'], path.join(MOBILE, 'images/icon.png'), 1024);
// In-app logo: white paw, so it looks the same in dark mode.
await png(out['mark-solid.svg'], path.join(MOBILE, 'images/logo-mark.png'), 1024);
// Android adaptive: 108dp canvas, 66dp safe zone -> keep mark ~ 0.42 of canvas.
await png(icon(C.white, 0.42), path.join(MOBILE, 'images/android-icon-foreground.png'), 1024);
await png(icon('bg-berry'), path.join(MOBILE, 'images/android-icon-background.png'), 1024);
await png(icon(C.white, 0.42), path.join(MOBILE, 'images/android-icon-monochrome.png'), 1024);
// Splash: colour mark on transparent; background colour comes from app.json.
await png(markSquare('color'), path.join(MOBILE, 'images/splash-icon.png'), 512);
await png(out['favicon.svg'], path.join(MOBILE, 'images/favicon.png'), 48);
await png(out['favicon.svg'], path.join(BRAND, 'png', 'favicon-512.png'), 512);

// iOS 26+ Icon Composer bundle
const ICON_DIR = path.join(MOBILE, 'expo.icon');
fs.rmSync(path.join(ICON_DIR, 'Assets'), { recursive: true, force: true });
fs.mkdirSync(path.join(ICON_DIR, 'Assets'), { recursive: true });
fs.writeFileSync(path.join(ICON_DIR, 'Assets', 'doseberry-glyph.svg'), iosGlyph);
fs.writeFileSync(
  path.join(ICON_DIR, 'icon.json'),
  JSON.stringify(
    {
      fill: { 'automatic-gradient': 'extended-srgb:0.90980,0.20392,0.43137,1.00000' },
      groups: [
        {
          layers: [{ 'image-name': 'doseberry-glyph.svg', name: 'doseberry-glyph' }],
          shadow: { kind: 'neutral', opacity: 0.5 },
          translucency: { enabled: true, value: 0.4 },
        },
      ],
      'supported-platforms': { circles: ['watchOS'], squares: 'shared' },
    },
    null,
    2,
  ) + '\n',
);
console.log('done', Object.keys(out).length, 'svgs');
