/**
 * Doseberry illustrations as SVG markup, rendered with react-native-svg's SvgXml.
 * Plain strings so the exact same art can be previewed outside the app.
 * Flat, rounded, brand-coloured; no outlines except small ink details.
 */

export type ArtTone = 'light' | 'dark' | 'onBrand';

type Palette = {
  blob: string;
  blobOpacity: number;
  ground: string;
  card: string;
  cardLine: string;
};

const PALETTES: Record<ArtTone, Palette> = {
  light: {
    blob: '#FFD6E4',
    blobOpacity: 0.9,
    ground: '#F3DCE6',
    card: '#FFFFFF',
    cardLine: '#F0E3EA',
  },
  dark: {
    blob: '#E8346E',
    blobOpacity: 0.22,
    ground: '#2A2236',
    card: '#221B2E',
    cardLine: '#3D3250',
  },
  onBrand: {
    blob: '#FFFFFF',
    blobOpacity: 0.16,
    ground: '#000000',
    card: '#FFFFFF',
    cardLine: '#F0E3EA',
  },
};

const INK = '#120E1A';
const BLUSH = '#FF9DB8';
const TONGUE = '#FF7A9C';
const AMBER = '#FFC56B';
const BERRY = '#E8346E';
const BERRY_LIGHT = '#FF6A95';
const VIOLET = '#8E3CF5';
const LEAF = '#12B886';
const LEAF_LIGHT = '#5CEBB8';

const DOG = { fur: '#C98B5A', light: '#F6DCC0', dark: '#8A5530' };
const CAT = { fur: '#9C93B8', light: '#EFEAF7', stripe: '#7C7299' };
const BUNNY = { fur: '#F4EEF8', shade: '#E3D9EC' };

const eye = (x: number, y: number, r = 3.6) =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="${INK}"/><circle cx="${x + 1.1}" cy="${y - 1.2}" r="${r / 3}" fill="#fff"/>`;

const sparkle = (x: number, y: number, s: number, fill = AMBER) =>
  `<path transform="translate(${x} ${y}) scale(${s})" d="M0-10C1-3 3-1 10 0C3 1 1 3 0 10C-1 3-3 1-10 0C-3-1-1-3 0-10Z" fill="${fill}"/>`;

/** Dog head centred on (0,0), about 70 wide. */
export function dogFace() {
  return `<g>
    <path d="M-30-12C-40-4-42 20-30 28C-22 24-20 4-22-10Z" fill="${DOG.dark}"/>
    <path d="M30-12C40-4 42 20 30 28C22 24 20 4 22-10Z" fill="${DOG.dark}"/>
    <circle r="32" fill="${DOG.fur}"/>
    <path d="M-6-31C-2-24 2-24 6-31" fill="none" stroke="${DOG.dark}" stroke-width="3" stroke-linecap="round" opacity=".35"/>
    <ellipse cy="12" rx="17" ry="13" fill="${DOG.light}"/>
    <ellipse cy="5" rx="6" ry="4.5" fill="${INK}"/>
    <path d="M-6 15Q0 20 6 15" fill="none" stroke="${INK}" stroke-width="2" stroke-linecap="round"/>
    <path d="M0 9V14" stroke="${INK}" stroke-width="2" stroke-linecap="round"/>
    <path d="M-3.5 17Q0 27 3.5 17Z" fill="${TONGUE}"/>
    ${eye(-11, -6)}${eye(11, -6)}
    <ellipse cx="-17" cy="6" rx="4.5" ry="2.6" fill="${BLUSH}" opacity=".7"/>
    <ellipse cx="17" cy="6" rx="4.5" ry="2.6" fill="${BLUSH}" opacity=".7"/>
  </g>`;
}

/** Cat head centred on (0,0), about 64 wide. */
export function catFace() {
  return `<g>
    <path d="M-26-10L-24-38L-6-22Z" fill="${CAT.fur}"/>
    <path d="M26-10L24-38L6-22Z" fill="${CAT.fur}"/>
    <path d="M-21-16L-20-31L-10-22Z" fill="${BLUSH}"/>
    <path d="M21-16L20-31L10-22Z" fill="${BLUSH}"/>
    <ellipse rx="30" ry="27" fill="${CAT.fur}"/>
    <path d="M0-24V-16M-7-22L-5-15M7-22L5-15" stroke="${CAT.stripe}" stroke-width="2.6" stroke-linecap="round"/>
    <ellipse cy="10" rx="11" ry="8" fill="${CAT.light}"/>
    <path d="M-4 5H4L0 9Z" fill="${TONGUE}"/>
    <path d="M0 9V12M-5 14Q0 16 0 12Q0 16 5 14" fill="none" stroke="${INK}" stroke-width="1.8" stroke-linecap="round"/>
    <path d="M-15-2Q-11-7-7-2M7-2Q11-7 15-2" fill="none" stroke="${INK}" stroke-width="2.8" stroke-linecap="round"/>
    <path d="M-16 10L-28 8M-16 14L-28 16M16 10L28 8M16 14L28 16" stroke="${INK}" stroke-width="1.4" stroke-linecap="round" opacity=".3"/>
    <ellipse cx="-17" cy="6" rx="4" ry="2.4" fill="${BLUSH}" opacity=".7"/>
    <ellipse cx="17" cy="6" rx="4" ry="2.4" fill="${BLUSH}" opacity=".7"/>
  </g>`;
}

/** Bunny head (the "other" species) centred on (0,0). */
export function bunnyFace() {
  return `<g>
    <ellipse cx="-11" cy="-36" rx="8" ry="22" transform="rotate(-12 -11 -36)" fill="${BUNNY.fur}"/>
    <ellipse cx="11" cy="-36" rx="8" ry="22" transform="rotate(12 11 -36)" fill="${BUNNY.fur}"/>
    <ellipse cx="-11" cy="-34" rx="4" ry="15" transform="rotate(-12 -11 -34)" fill="${BLUSH}"/>
    <ellipse cx="11" cy="-34" rx="4" ry="15" transform="rotate(12 11 -34)" fill="${BLUSH}"/>
    <ellipse rx="28" ry="26" fill="${BUNNY.fur}"/>
    <ellipse cy="10" rx="12" ry="8" fill="${BUNNY.shade}"/>
    <path d="M-3.5 5H3.5L0 8.5Z" fill="${TONGUE}"/>
    <path d="M0 8.5V11M-4 13Q0 15 0 11Q0 15 4 13" fill="none" stroke="${INK}" stroke-width="1.8" stroke-linecap="round"/>
    ${eye(-10, -4, 3.4)}${eye(10, -4, 3.4)}
    <ellipse cx="-16" cy="6" rx="4" ry="2.4" fill="${BLUSH}" opacity=".7"/>
    <ellipse cx="16" cy="6" rx="4" ry="2.4" fill="${BLUSH}" opacity=".7"/>
  </g>`;
}

const capsule = (
  x: number,
  y: number,
  rot: number,
  s = 1,
) => `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${s})">
    <rect x="-26" y="-11" width="52" height="22" rx="11" fill="#FFFFFF"/>
    <path d="M0-11H-15A11 11 0 0 0-15 11H0Z" fill="${BERRY}"/>
    <rect x="-20" y="-6" width="12" height="3.2" rx="1.6" fill="#fff" opacity=".55"/>
    <rect x="-26" y="-11" width="52" height="22" rx="11" fill="none" stroke="${INK}" stroke-opacity=".08"/>
  </g>`;

const heart = (x: number, y: number, s: number, fill = BERRY_LIGHT) =>
  `<path transform="translate(${x} ${y}) scale(${s})" d="M0 8C-9 2-12-3-9-7C-6-10-2-9 0-5C2-9 6-10 9-7C12-3 9 2 0 8Z" fill="${fill}"/>`;

const blob = (p: Palette, cx: number, cy: number, r: number, id: string) => `
  <defs><radialGradient id="${id}" cx="50%" cy="50%" r="50%">
    <stop offset="0" stop-color="${p.blob}" stop-opacity="${p.blobOpacity}"/>
    <stop offset="1" stop-color="${p.blob}" stop-opacity="0"/>
  </radialGradient></defs>
  <circle cx="${cx}" cy="${cy}" r="${r}" fill="url(#${id})"/>`;

/** A dog and a cat sitting together under a floating capsule. 320 × 220. */
export function petPals(tone: ArtTone) {
  const p = PALETTES[tone];
  const ground = tone === 'onBrand' ? 'opacity=".12"' : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 220">
  ${blob(p, 160, 120, 120, 'pp-blob')}
  <ellipse cx="162" cy="204" rx="108" ry="10" fill="${p.ground}" ${ground}/>
  <path d="M140 190C162 186 168 170 162 160" fill="none" stroke="${DOG.fur}" stroke-width="9" stroke-linecap="round"/>
  <path d="M78 204C74 162 84 128 110 128C136 128 146 162 142 204Z" fill="${DOG.fur}"/>
  <ellipse cx="110" cy="176" rx="16" ry="22" fill="${DOG.light}"/>
  <rect x="91" y="184" width="14" height="20" rx="7" fill="${DOG.fur}"/>
  <rect x="115" y="184" width="14" height="20" rx="7" fill="${DOG.fur}"/>
  <ellipse cx="98" cy="202" rx="8" ry="4" fill="${DOG.light}"/>
  <ellipse cx="122" cy="202" rx="8" ry="4" fill="${DOG.light}"/>
  <path d="M86 130Q110 142 134 130" fill="none" stroke="${BERRY}" stroke-width="6" stroke-linecap="round"/>
  <circle cx="110" cy="140" r="5.5" fill="${AMBER}"/>
  <g transform="translate(110 100)">${dogFace()}</g>

  <path d="M236 198C264 198 268 168 252 154" fill="none" stroke="${CAT.fur}" stroke-width="8" stroke-linecap="round"/>
  <path d="M188 204C184 164 194 136 214 136C234 136 244 164 240 204Z" fill="${CAT.fur}"/>
  <ellipse cx="214" cy="180" rx="12" ry="18" fill="${CAT.light}"/>
  <rect x="201" y="186" width="12" height="18" rx="6" fill="${CAT.fur}"/>
  <rect x="216" y="186" width="12" height="18" rx="6" fill="${CAT.fur}"/>
  <ellipse cx="207" cy="203" rx="7" ry="3.5" fill="${CAT.light}"/>
  <ellipse cx="222" cy="203" rx="7" ry="3.5" fill="${CAT.light}"/>
  <g transform="translate(214 112)">${catFace()}</g>

  ${capsule(162, 52, -28)}
  ${heart(254, 60, 1.3)}
  ${sparkle(64, 58, 0.9)}
  ${sparkle(282, 120, 0.6, LEAF_LIGHT)}
  ${sparkle(46, 132, 0.5, VIOLET)}
  <circle cx="214" cy="40" r="4" fill="${LEAF_LIGHT}"/>
  <circle cx="98" cy="40" r="3" fill="${BERRY_LIGHT}"/>
</svg>`;
}

/** Dog, cat and bunny faces in a row: "any pet". 320 × 200. */
export function petTrio(tone: ArtTone) {
  const p = PALETTES[tone];
  const tile = (x: number, y: number, fill: string, face: string) => `
    <g transform="translate(${x} ${y})">
      <circle r="46" fill="${fill}"/>
      <g transform="translate(0 6)">${face}</g>
    </g>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 200">
  ${blob(p, 160, 110, 120, 'pt-blob')}
  ${tile(70, 120, tone === 'dark' ? '#3A2A20' : '#FCEBDD', dogFace())}
  ${tile(250, 120, tone === 'dark' ? '#2B2840' : '#ECE8F8', bunnyFace())}
  ${tile(160, 96, tone === 'dark' ? '#2F2A3E' : '#F1EEF8', catFace())}
  ${sparkle(110, 34, 0.8)}
  ${heart(214, 40, 1.2)}
  ${sparkle(296, 60, 0.5, LEAF_LIGHT)}
  <circle cx="30" cy="70" r="4" fill="${BERRY_LIGHT}"/>
</svg>`;
}

/** A dose log card with given / given / overdue rows and a paw stamp. 320 × 200. */
export function doseLog(tone: ArtTone) {
  const p = PALETTES[tone];
  const row = (y: number, kind: 'given' | 'overdue', w: number) => {
    const mark =
      kind === 'given'
        ? `<circle cx="0" cy="0" r="11" fill="${LEAF}"/><path d="M-5 0L-1.5 4L5.5-4" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>`
        : `<circle cx="0" cy="0" r="10" fill="none" stroke="${BERRY}" stroke-width="2.4" stroke-dasharray="4 3.2"/>`;
    return `<g transform="translate(118 ${y})">${mark}
      <rect x="22" y="-8" width="${w}" height="7" rx="3.5" fill="${p.cardLine}"/>
      <rect x="22" y="3" width="${w * 0.55}" height="5" rx="2.5" fill="${p.cardLine}" opacity=".7"/></g>`;
  };
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 200">
  ${blob(p, 160, 104, 112, 'dl-blob')}
  <g transform="rotate(-4 160 104)">
    <rect x="92" y="30" width="148" height="150" rx="20" fill="${p.card}"/>
    <rect x="92" y="30" width="148" height="150" rx="20" fill="none" stroke="${INK}" stroke-opacity=".06"/>
    <rect x="132" y="22" width="68" height="18" rx="9" fill="${VIOLET}"/>
    ${row(72, 'given', 76)}
    ${row(110, 'given', 62)}
    ${row(148, 'overdue', 70)}
  </g>
  <g transform="translate(244 150) rotate(14)">
    <circle r="26" fill="${BERRY}"/>
    <ellipse cy="5" rx="9" ry="7.5" fill="#fff"/>
    <circle cx="-10" cy="-5" r="4" fill="#fff"/><circle cx="-3.5" cy="-11" r="4" fill="#fff"/>
    <circle cx="3.5" cy="-11" r="4" fill="#fff"/><circle cx="10" cy="-5" r="4" fill="#fff"/>
  </g>
  ${sparkle(76, 56, 0.8)}
  ${sparkle(262, 48, 0.55, LEAF_LIGHT)}
  <circle cx="70" cy="140" r="4" fill="${BERRY_LIGHT}"/>
</svg>`;
}

/** Two people and a dog joined by a dotted line and a heart. 320 × 200. */
export function careCircle(tone: ArtTone) {
  const p = PALETTES[tone];
  const person = (x: number, y: number, bg: string, skin: string, hair: string, shirt: string) => `
    <g transform="translate(${x} ${y})">
      <circle r="40" fill="${bg}"/>
      <clipPath id="cc-${x}"><circle r="40"/></clipPath>
      <g clip-path="url(#cc-${x})">
        <path d="M-30 44C-28 22-16 14 0 14C16 14 28 22 30 44Z" fill="${shirt}"/>
        <circle cy="-6" r="15" fill="${skin}"/>
        <path d="M-16-6C-17-22-6-28 2-26C12-25 17-16 15-6C10-12 2-16-6-14C-10-13-13-10-16-6Z" fill="${hair}"/>
        <circle cx="-5" cy="-3" r="1.8" fill="${INK}"/><circle cx="5" cy="-3" r="1.8" fill="${INK}"/>
        <path d="M-4 3Q0 6 4 3" fill="none" stroke="${INK}" stroke-width="1.6" stroke-linecap="round"/>
      </g>
    </g>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 200">
  ${blob(p, 160, 110, 118, 'cc-blob')}
  <path d="M84 96C110 40 210 40 236 96" fill="none" stroke="${BERRY_LIGHT}" stroke-width="3" stroke-linecap="round" stroke-dasharray="2 9"/>
  ${person(76, 120, tone === 'dark' ? '#3A1426' : '#FFE3EC', '#F2C6A0', '#3B2A4A', BERRY)}
  ${person(244, 120, tone === 'dark' ? '#2B2147' : '#EDE3FF', '#B9805A', '#1F1630', VIOLET)}
  <g transform="translate(160 136)"><circle r="44" fill="${tone === 'dark' ? '#3A2A20' : '#FCEBDD'}"/><g transform="translate(0 6) scale(.92)">${dogFace()}</g></g>
  ${heart(160, 44, 1.8, tone === 'onBrand' ? '#FFFFFF' : BERRY)}
  ${sparkle(118, 30, 0.6)}
  ${sparkle(206, 28, 0.5, LEAF_LIGHT)}
</svg>`;
}

export const ART = { petPals, petTrio, doseLog, careCircle } as const;
export type ArtName = keyof typeof ART;

export type AvatarSpecies = 'DOG' | 'CAT' | 'OTHER';

const AVATAR_BG: Record<AvatarSpecies, { light: string; dark: string }> = {
  DOG: { light: '#FCEBDD', dark: '#3A2A20' },
  CAT: { light: '#ECE8F8', dark: '#2B2840' },
  OTHER: { light: '#FFE3EC', dark: '#3A1426' },
};

/** Round pet avatar: species face on a soft tile. viewBox 100 × 100. */
export function petAvatar(species: AvatarSpecies, tone: 'light' | 'dark') {
  const face = species === 'DOG' ? dogFace() : species === 'CAT' ? catFace() : bunnyFace();
  const y = species === 'OTHER' ? 60 : 54;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
  <clipPath id="av"><circle cx="50" cy="50" r="50"/></clipPath>
  <g clip-path="url(#av)">
    <rect width="100" height="100" fill="${AVATAR_BG[species][tone]}"/>
    <g transform="translate(50 ${y}) scale(${species === 'OTHER' ? 0.95 : 1.05})">${face}</g>
  </g>
</svg>`;
}
