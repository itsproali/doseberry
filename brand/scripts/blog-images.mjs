// Blog pictures (1200 × 630 JPEG, also used as the social preview): node blog-images.mjs ../..
// Covers are <post slug>.jpg; pictures inside a post are <post slug>-<name>.jpg.
import fs from 'node:fs';
import path from 'node:path';
import opentype from 'opentype.js';
import sharp from 'sharp';

const WEB = path.join(process.argv[2], 'apps/web/public');
const OUT = path.join(WEB, 'blog-images');
fs.mkdirSync(OUT, { recursive: true });

const fontFile = new URL(
  './node_modules/@fontsource/sora/files/sora-latin-600-normal.woff',
  import.meta.url,
).pathname;
const bytes = fs.readFileSync(fontFile);
const sora = opentype.parse(
  bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
);

/** Outlined text, so the pictures don't depend on installed fonts. */
function text(str, x, y, size, { fill = '#F6F1FB', center = false } = {}) {
  const left = center ? x - sora.getAdvanceWidth(str, size) / 2 : x;
  return `<path d="${sora.getPath(str, left, y, size).toPathData(2)}" fill="${fill}"/>`;
}

// ---------- Characters, cut out of the site illustrations ----------
const art = (name) => fs.readFileSync(path.join(WEB, 'art', `${name}.svg`), 'utf8');
const inner = (svg) => svg.replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '');
function cut(svg, from, to) {
  const start = svg.indexOf(from);
  const end = svg.indexOf(to, start);
  if (start < 0 || end < 0) throw new Error(`Illustration changed: ${from}`);
  return svg.slice(start, end);
}
const pair = art('dog-and-cat');
const DOG = cut(pair, '<path d="M140 190C', '<path d="M236 198C');
const CAT = cut(pair, '<path d="M236 198C', '<g transform="translate(162 52)');
const BUNNY = cut(
  art('dog-cat-bunny'),
  '<g transform="translate(250 120)">',
  '<g transform="translate(160 96)">',
);

const at = (x, y, s, body, rotate = 0) =>
  `<g transform="translate(${x} ${y}) rotate(${rotate}) scale(${s})">${body}</g>`;
/** (x, y) is the middle of the feet. */
const shadow = (w) => `<ellipse rx="${w}" ry="7" fill="#0B0716" opacity=".45"/>`;
const dog = (x, y, s) => at(x, y, s, shadow(50) + `<g transform="translate(-110 -204)">${DOG}</g>`);
const cat = (x, y, s) => at(x, y, s, shadow(42) + `<g transform="translate(-214 -204)">${CAT}</g>`);
/** (x, y) is the centre of the round portrait. */
const bunny = (x, y, s) => at(x, y, s, `<g transform="translate(-250 -120)">${BUNNY}</g>`);
const picture = (name, x, y, s) => at(x, y, s, inner(art(name)));

/** The website's logo, 286 × 100 at (x, y). */
const LOGO = inner(
  fs.readFileSync(path.join(process.argv[2], 'brand/svg/logo-horizontal-white-solid.svg'), 'utf8'),
).replace(/<title>.*?<\/title>/, '');
const logo = (x, y) => `<g transform="translate(${x} ${y}) scale(${100 / 280})">${LOGO}</g>`;

// ---------- Props, drawn around (0, 0) ----------
const pill = `<rect x="-26" y="-11" width="52" height="22" rx="11" fill="#fff"/>
  <path d="M0-11H-15A11 11 0 0 0-15 11H0Z" fill="#E8346E"/>
  <rect x="-20" y="-6" width="12" height="3.2" rx="1.6" fill="#fff" opacity=".55"/>`;
const heart = `<path d="M0 8C-9 2-12-3-9-7C-6-10-2-9 0-5C2-9 6-10 9-7C12-3 9 2 0 8Z" fill="#FF6A95"/>`;
const star = (fill) =>
  `<path d="M0-10C1-3 3-1 10 0C3 1 1 3 0 10C-1 3-3 1-10 0C-3-1-1-3 0-10Z" fill="${fill}"/>`;
const treat = `<path d="M-22-9A10 10 0 1 0-34 0A10 10 0 1 0-22 9H22A10 10 0 1 0 34 0A10 10 0 1 0 22-9Z" fill="#E0A56B"/>
  <path d="M-16-4H14" stroke="#F6DCC0" stroke-width="3" stroke-linecap="round" opacity=".7"/>`;
const tick = `<circle r="13" fill="#12B886"/><path d="M-6 0L-2 4.5L6.500-4.5" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>`;
const bowl = `<ellipse cy="-14" rx="46" ry="10" fill="#7A2BD6"/><ellipse cy="-15" rx="38" ry="7" fill="#C98B5A"/>
  <path d="M-46-14C-44 8-34 18-26 18H26C34 18 44 8 46-14C30-4-30-4-46-14Z" fill="#8E3CF5"/>`;
const clock = `<circle r="50" fill="#F6F1FB"/><circle r="50" fill="none" stroke="#8E3CF5" stroke-width="7"/>
  <path d="M0-38V-32M38 0H32M0 38V32M-38 0H-32" stroke="#9C93B8" stroke-width="4" stroke-linecap="round"/>
  <path d="M0-26V0L18 12" fill="none" stroke="#1F1636" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>
  <circle r="5" fill="#E8346E"/>`;
const bottle = `<rect x="-24" y="-44" width="48" height="16" rx="5" fill="#F6F1FB"/>
  <rect x="-29" y="-28" width="58" height="76" rx="12" fill="#FF9A4D"/>
  <rect x="-29" y="-8" width="58" height="36" fill="#fff"/>
  <path d="M-19 2H8M-19 11H18M-19 20H0" stroke="#9C93B8" stroke-width="4" stroke-linecap="round"/>`;
const phone = `<rect x="-24" y="-46" width="48" height="92" rx="11" fill="#0F0B16" stroke="#5B4B7A" stroke-width="3"/>
  <path d="M-6 28C-20 14-18-8-10-16C-6-20-1-10-4-5C-6-1 3 11 7 9C12 6 18 14 14 18C8 26 0 32-6 28Z" fill="#34E3A4"/>`;
const list = `<rect x="-36" y="-46" width="72" height="92" rx="10" fill="#F6F1FB"/>
  <rect x="-18" y="-54" width="36" height="15" rx="7" fill="#8E3CF5"/>
  ${[-20, 4, 28].map((y) => at(-20, y, 0.55, tick) + `<path d="M-5 ${y}H24" stroke="#9C93B8" stroke-width="5" stroke-linecap="round"/>`).join('')}`;
const cabinet = `<rect x="-52" y="-48" width="104" height="96" rx="10" fill="#4A3A6B"/>
  <rect x="-46" y="-42" width="44" height="84" rx="6" fill="#64508F"/><rect x="2" y="-42" width="44" height="84" rx="6" fill="#64508F"/>
  <rect x="-13" y="-6" width="26" height="22" rx="6" fill="#FFC56B"/>
  <path d="M-8-6V-13A8 8 0 0 1 8-13V-6" fill="none" stroke="#FFC56B" stroke-width="5"/><circle cy="4" r="3.5" fill="#4A3A6B"/>`;
const apart = `${at(-27, 6, 0.72, bottle)}${at(27, 6, 0.72, bottle.replace('#FF9A4D', '#5FA8FF'))}
  <path d="M0-44V48" stroke="#FF6A95" stroke-width="4" stroke-linecap="round" stroke-dasharray="5 9"/>`;
const key = `<circle r="15" fill="none" stroke="#FFC56B" stroke-width="8"/><path d="M15 0H58M44 0V14M56 0V11" fill="none" stroke="#FFC56B" stroke-width="8" stroke-linecap="round"/>`;
const question = `<path d="M-34-30H34A14 14 0 0 1 48-16V14A14 14 0 0 1 34 28H-10L-26 46V28H-34A14 14 0 0 1-48 14V-16A14 14 0 0 1-34-30Z" fill="#F6F1FB"/>${text('?', 0, 19, 54, { fill: '#E8346E', center: true })}`;

function calendar() {
  const cells = Array.from({ length: 20 }, (_, i) => {
    const x = -64 + (i % 5) * 32;
    const y = -22 + Math.floor(i / 5) * 26;
    return i === 7
      ? `<circle cx="${x}" cy="${y}" r="17" fill="#FFD3E1"/>${at(x, y, 0.5, pill, -28)}`
      : `<rect x="${x - 9}" y="${y - 8}" width="18" height="16" rx="5" fill="#DAD0E8"/>`;
  }).join('');
  return `<rect x="-92" y="-82" width="184" height="164" rx="18" fill="#F6F1FB"/>
    <path d="M-92-46V-64A18 18 0 0 1-74-82H74A18 18 0 0 1 92-64V-46Z" fill="#E8346E"/>
    <path d="M-48-94V-70M48-94V-70" stroke="#C3BAD3" stroke-width="8" stroke-linecap="round"/>${cells}`;
}

const sparkle = [
  logo(34, 24),
  at(600, 70, 1.6, star('#FFC56B')),
  at(1090, 150, 1.8, star('#5CEBB8')),
  at(1050, 500, 1.4, star('#A874FF')),
  at(170, 470, 1.3, star('#FF6A95')),
].join('');

const scene = (
  body,
  extras = sparkle,
) => `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2A1838"/><stop offset="1" stop-color="#1A1233"/></linearGradient>
    <radialGradient id="glow"><stop offset="0" stop-color="#E8346E" stop-opacity=".32"/><stop offset="1" stop-color="#E8346E" stop-opacity="0"/></radialGradient>
    <radialGradient id="glow2"><stop offset="0" stop-color="#8E3CF5" stop-opacity=".34"/><stop offset="1" stop-color="#8E3CF5" stop-opacity="0"/></radialGradient>
  </defs>
  <rect width="1200" height="630" fill="url(#bg)"/>
  <circle cx="380" cy="330" r="430" fill="url(#glow)"/><circle cx="900" cy="260" r="430" fill="url(#glow2)"/>
  ${extras}${body}</svg>`;

/** Three captioned panels. */
const panels = (items) =>
  scene(
    items
      .map(([icon, line1, line2], i) => {
        const x = 215 + i * 385;
        return `<rect x="${x - 175}" y="70" width="350" height="440" rx="36" fill="#fff" fill-opacity=".07" stroke="#fff" stroke-opacity=".14" stroke-width="2"/>
          <circle cx="${x}" cy="70" r="34" fill="#E8346E"/>${text(String(i + 1), x, 84, 38, { center: true })}
          ${at(x, 240, 1.75, icon)}${text(line1, x, 407, 40, { center: true })}${text(line2, x, 459, 40, { center: true })}`;
      })
      .join(''),
    logo(457, 533),
  );

const card = () => {
  const rows = [
    'What and how much',
    'When, and with food?',
    'Where it is kept',
    'If a dose is missed',
    'Vet and emergency vet',
  ];
  return scene(
    `<g transform="rotate(-2 440 315)"><rect x="90" y="50" width="700" height="530" rx="30" fill="#FFF7FA"/>
      <path d="M90 150V80A30 30 0 0 1 120 50H760A30 30 0 0 1 790 80V150Z" fill="#E8346E"/>
      ${text('Medication card', 130, 118, 48)}
      ${rows.map((row, i) => at(150, 206 + i * 76, 1.3, tick) + text(row, 188, 219 + i * 76, 38, { fill: '#1F1636' }) + `<path d="M188 ${238 + i * 76}H740" stroke="#DAD0E8" stroke-width="3"/>`).join('')}</g>
    ${dog(985, 560, 2.6)}`,
    logo(850, 40),
  );
};

const pictures = {
  'how-to-give-a-cat-a-pill': scene(
    cat(520, 565, 2.9) +
      at(840, 520, 2.1, bowl) +
      at(830, 250, 3, pill, -28) +
      at(300, 230, 4, heart),
  ),
  'share-pet-medication-schedule': scene(picture('family-care-circle', 120, 10, 3)),
  'monthly-preventatives-reminders': scene(at(760, 320, 2.25, calendar()) + dog(330, 565, 2.75)),
  'medication-log-before-vet-visit': scene(
    picture('medication-log', 300, 40, 2.75) + cat(300, 565, 2.5),
  ),
  'how-to-give-a-dog-a-pill': scene(
    dog(370, 565, 2.9) +
      at(720, 500, 1.9, treat) +
      at(720, 330, 1.9, treat) +
      at(965, 415, 1.9, treat) +
      at(965, 410, 1.15, pill, -20) +
      at(860, 170, 4, heart),
  ),
  'how-to-give-a-dog-a-pill-treats': panels([
    [treat, 'Plain treat', 'first'],
    [treat + at(0, -2, 0.85, pill, -20), 'Treat with', 'the pill'],
    [treat, 'Plain treat', 'straight after'],
  ]),
  'missed-pet-medication-dose': scene(
    at(720, 330, 3.7, clock) +
      cat(350, 565, 2.6) +
      at(530, 130, 1.7, question) +
      at(985, 490, 2.6, pill, -28),
  ),
  'missed-pet-medication-dose-steps': panels([
    [list, 'Check', 'the log'],
    [bottle, 'Read', 'the label'],
    [phone, 'Call', 'your vet'],
  ]),
  'pet-sitter-medication-instructions': scene(
    at(650, 310, 4, list, 4) +
      dog(330, 565, 2.75) +
      at(890, 250, 2.6, key, 25) +
      bunny(980, 460, 1.7),
  ),
  'pet-sitter-medication-instructions-card': card(),
  'store-pet-medication-safely': scene(
    at(730, 300, 4, cabinet) + cat(320, 565, 2.6) + at(1040, 480, 1.9, bottle),
  ),
  'store-pet-medication-safely-rules': panels([
    [bottle, 'Original', 'container'],
    [cabinet, 'Closed', 'cabinet'],
    [apart, 'Away from', 'yours'],
  ]),
};
for (const [name, svg] of Object.entries(pictures)) {
  await sharp(Buffer.from(svg))
    .jpeg({ quality: 86, mozjpeg: true })
    .toFile(path.join(OUT, `${name}.jpg`));
}
console.log('done', Object.keys(pictures).length, 'pictures');
