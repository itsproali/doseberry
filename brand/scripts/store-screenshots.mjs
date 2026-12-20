// Store screenshots. Each slide: a short caption (under 20% of the height, Play's limit), the raw
// screen as a frameless tilted card (Play discourages device frames), the screen's key part
// lifted out of it at a larger size, and a pet illustration. Output has no alpha channel
// (both stores reject it).
// Reads brand/store/<platform>/raw/*.png, writes brand/store/<platform>/*.png.
//   node store-screenshots.mjs ../.. [ios|android]
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import opentype from 'opentype.js';

const ROOT = process.argv[2];
const STORE = path.join(ROOT, 'brand/store');
const ART = path.join(ROOT, 'apps/web/public/art');

// App Store 6.9" and Play 9:16 (the size Play needs for promotion).
const PLATFORMS = {
  ios: { W: 1320, H: 2868, cardW: 0.74 },
  android: { W: 1080, H: 1920, cardW: 0.66 },
};

// pop: the part of the raw screen to lift out, [x, y, w, h] in raw pixels per platform.
// side: which way the card leans and the pop slides (1 right, -1 left).
const SLIDES = [
  {
    name: '01-today',
    caption: ['Never miss', 'a dose'],
    pop: { ios: [60, 1062, 1200, 297], android: [54, 767, 972, 257] },
    side: 1,
    art: 'dog-and-cat.svg',
  },
  {
    name: '02-household',
    caption: ['Share the care'],
    pop: { ios: [60, 1053, 1200, 432], android: [54, 757, 972, 373] },
    side: -1,
    art: 'family-care-circle.svg',
  },
  {
    name: '03-history',
    caption: ['Know who', 'gave it'],
    pop: { ios: [60, 708, 1200, 186], android: [54, 459, 972, 151] },
    side: 1,
    art: 'cat.svg',
  },
  {
    name: '04-pet-biscuit',
    caption: ['Every pet,', 'every med'],
    pop: { ios: [60, 1332, 1200, 447], android: [54, 1009, 972, 388] },
    side: -1,
    art: 'dog-cat-bunny.svg',
  },
  {
    name: '05-schedule',
    caption: ['Any schedule'],
    pop: { ios: [30, 650, 1260, 530], android: [24, 358, 1032, 460] },
    side: 1,
    art: 'medication-log.svg',
  },
  {
    name: '06-medication',
    caption: ['Follow your', 'vet’s plan'],
    pop: { ios: [60, 1035, 1200, 333], android: [54, 746, 972, 290] },
    side: -1,
    art: 'dog.svg',
  },
];

const fontDir = new URL('./node_modules/@fontsource/sora/files', import.meta.url).pathname;
const fb = fs.readFileSync(`${fontDir}/sora-latin-700-normal.woff`);
const sora = opentype.parse(fb.buffer.slice(fb.byteOffset, fb.byteOffset + fb.byteLength));

/** A centred line of outlined text; y is the baseline. */
function line(str, cx, y, size) {
  const box = sora.getPath(str, 0, 0, size).getBoundingBox();
  const x = cx - (box.x2 - box.x1) / 2 - box.x1;
  return `<path d="${sora.getPath(str, x, y, size).toPathData(2)}" fill="#FFFFFF"/>`;
}

/** Image with rounded corners, a hairline border and a soft shadow, on a transparent pad. */
async function card(input, w, h, radius, shadow) {
  const pad = Math.round(shadow * 3);
  const mask = Buffer.from(
    `<svg width="${w}" height="${h}"><rect width="${w}" height="${h}" rx="${radius}" fill="#fff"/></svg>`,
  );
  const img = await sharp(input)
    .resize(w, h)
    .composite([{ input: mask, blend: 'dest-in' }])
    .png()
    .toBuffer();
  const W = w + pad * 2;
  const H = h + pad * 2;
  const under = `<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">
    <defs><filter id="s" x="-50%" y="-50%" width="200%" height="200%">
      <feDropShadow dx="0" dy="${shadow * 0.6}" stdDeviation="${shadow}" flood-color="#1A0630" flood-opacity=".6"/>
    </filter></defs>
    <rect x="${pad}" y="${pad}" width="${w}" height="${h}" rx="${radius}" fill="#0F0B16" filter="url(#s)"/>
  </svg>`;
  const over = `<svg width="${W}" height="${H}"><rect x="${pad + 1}" y="${pad + 1}" width="${w - 2}" height="${h - 2}" rx="${radius}" fill="none" stroke="#FFFFFF" stroke-opacity=".22" stroke-width="3"/></svg>`;
  const buf = await sharp(Buffer.from(under))
    .composite([
      { input: img, left: pad, top: pad },
      { input: Buffer.from(over), left: 0, top: 0 },
    ])
    .png()
    .toBuffer();
  return { buf, pad };
}

async function rotated(buf, deg) {
  const out = await sharp(buf)
    .rotate(deg, { background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png()
    .toBuffer({ resolveWithObject: true });
  return { buf: out.data, w: out.info.width, h: out.info.height };
}

const sparkle = (x, y, s, o = 0.9) =>
  `<path transform="translate(${x} ${y}) scale(${s / 24})" d="M12 0 C13 7 17 11 24 12 C17 13 13 17 12 24 C11 17 7 13 0 12 C7 11 11 7 12 0Z" fill="#FFFFFF" fill-opacity="${o}"/>`;

/** Clip a part to [0, W] × [0, H] so sharp accepts it, keeping its placement. */
async function place(buf, w, h, left, top, W, H) {
  const l = Math.round(left);
  const t = Math.round(top);
  const x0 = Math.max(0, -l);
  const y0 = Math.max(0, -t);
  const x1 = Math.min(w, W - l);
  const y1 = Math.min(h, H - t);
  if (x1 <= x0 || y1 <= y0) return null;
  const input = await sharp(buf)
    .extract({ left: x0, top: y0, width: x1 - x0, height: y1 - y0 })
    .toBuffer();
  return { input, left: l + x0, top: t + y0 };
}

async function slide(platform, s) {
  const { W, H, cardW } = PLATFORMS[platform];
  const raw = path.join(STORE, platform, 'raw', `${s.name}.png`);
  const meta = await sharp(raw).metadata();
  const u = W / 100; // layout unit

  // Caption: top band, under 20% of the height.
  const size = Math.round(W * 0.088);
  const capY = H * 0.045;
  const lines = s.caption.map((t, i) => line(t, W / 2, capY + size * (1 + i * 1.12), size));
  const capBottom = capY + size * (1 + (s.caption.length - 1) * 1.12) + size * 0.3;

  // Screen card, tilted towards s.side.
  const cw = Math.round(W * cardW);
  const scale = cw / meta.width;
  const ch = Math.round(meta.height * scale);
  const { buf: cardBuf, pad } = await card(raw, cw, ch, Math.round(cw * 0.075), u * 2.2);
  const tilt = -2.5 * s.side;
  const c = await rotated(cardBuf, tilt);
  const cardCx = W / 2 - s.side * u * 4;
  const cardTop = Math.max(capBottom + u * 6, H * 0.2);
  const cardLeft = cardCx - c.w / 2;
  const cardTopPx = cardTop - pad;

  // Lifted part: the same pixels, bigger, sliding out the other side.
  const [px, py, pw, ph] = s.pop[platform];
  const popScale = scale * 1.14;
  const pwS = Math.round(pw * popScale);
  const phS = Math.round(ph * popScale);
  const crop = await sharp(raw).extract({ left: px, top: py, width: pw, height: ph }).toBuffer();
  const { buf: popBuf } = await card(
    crop,
    pwS,
    phS,
    Math.round(Math.min(phS * 0.22, u * 4.5)),
    u * 2.6,
  );
  const p = await rotated(popBuf, 1.5 * s.side);
  // Slide out towards s.side, but stay fully on the canvas.
  const margin = u * 2;
  const popCx = Math.min(Math.max(W / 2 + s.side * u * 7, margin + p.w / 2), W - margin - p.w / 2);
  const popCy = cardTop + (py + ph / 2) * scale;

  // Illustration peeking in at the bottom, opposite the pop.
  const artW = Math.round(W * (s.art.startsWith('dog.') || s.art.startsWith('cat.') ? 0.3 : 0.46));
  const art = await sharp(path.join(ART, s.art), { density: 300 }).resize(artW).png().toBuffer();
  const artMeta = await sharp(art).metadata();
  // On the side the card leans away from, where there is room.
  const artLeft = s.side === 1 ? W - artMeta.width + u * 3 : -u * 3;
  const artTop = H - artMeta.height * 0.85;

  const bg = `<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#FF5C8D"/><stop offset=".5" stop-color="#E02F6B"/><stop offset="1" stop-color="#7B34E8"/>
    </linearGradient>
    <radialGradient id="hi" cx="${s.side === 1 ? 0.15 : 0.85}" cy="0" r=".8">
      <stop offset="0" stop-color="#FFFFFF" stop-opacity=".32"/><stop offset="1" stop-color="#FFFFFF" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="lo" cx="${s.side === 1 ? 1 : 0}" cy="1" r=".75">
      <stop offset="0" stop-color="#2A0F4A" stop-opacity=".55"/><stop offset="1" stop-color="#2A0F4A" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="${W}" height="${H}" fill="url(#g)"/>
  <rect width="${W}" height="${H}" fill="url(#hi)"/>
  <rect width="${W}" height="${H}" fill="url(#lo)"/>
  <circle cx="${W / 2 + s.side * W * 0.42}" cy="${H * 0.42}" r="${W * 0.22}" fill="#FFFFFF" fill-opacity=".07"/>
  <circle cx="${W / 2 - s.side * W * 0.46}" cy="${H * 0.7}" r="${W * 0.16}" fill="#FFFFFF" fill-opacity=".06"/>
  ${lines.join('\n  ')}
</svg>`;
  const deco = `<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">
  ${sparkle(W / 2 + s.side * W * 0.38, cardTop - u * 4, u * 5)}
  ${sparkle(W / 2 + s.side * W * 0.43, cardTop + u * 3, u * 2.6, 0.7)}
  ${sparkle(W / 2 - s.side * W * 0.44, popCy + phS * 0.9, u * 3.2, 0.8)}
</svg>`;

  const layers = (
    await Promise.all([
      // Art first: it peeks out from behind the card.
      place(art, artMeta.width, artMeta.height, artLeft, artTop, W, H),
      place(c.buf, c.w, c.h, cardLeft, cardTopPx, W, H),
      place(p.buf, p.w, p.h, popCx - p.w / 2, popCy - p.h / 2, W, H),
    ])
  ).filter(Boolean);
  layers.push({ input: Buffer.from(deco), left: 0, top: 0 });

  const out = path.join(STORE, platform, `${s.name}.png`);
  const flat = await sharp(Buffer.from(bg)).composite(layers).png().toBuffer();
  await sharp(flat).flatten({ background: '#E02F6B' }).removeAlpha().png().toFile(out);
  // App Store Connect requires the 6.3" size too; same shape, so a resize is enough.
  if (platform === 'ios') {
    const small = path.join(STORE, 'ios/6.3');
    fs.mkdirSync(small, { recursive: true });
    await sharp(out)
      .resize(1206, 2622, { fit: 'fill' })
      .toFile(path.join(small, `${s.name}.png`));
  }
  return path.relative(ROOT, out);
}

const only = process.argv[3];
for (const platform of Object.keys(PLATFORMS)) {
  if (only && only !== platform) continue;
  for (const s of SLIDES) {
    if (!fs.existsSync(path.join(STORE, platform, 'raw', `${s.name}.png`))) continue;
    console.log('wrote', await slide(platform, s));
  }
}
