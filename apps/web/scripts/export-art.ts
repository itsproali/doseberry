/**
 * Exports the app's illustrations (apps/mobile/src/components/illustrations/art.ts) as SVG files
 * for the website, so the site and the app share one set of art. Run after changing the art:
 *   pnpm --filter @doseberry/web art
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ART, petAvatar } from '../../mobile/src/components/illustrations/art.ts';

const out = join(dirname(fileURLToPath(import.meta.url)), '../public/art');
mkdirSync(out, { recursive: true });

const files: Record<string, string> = {
  'dog-and-cat.svg': ART.petPals('dark'),
  'dog-cat-bunny.svg': ART.petTrio('dark'),
  'medication-log.svg': ART.doseLog('dark'),
  'family-care-circle.svg': ART.careCircle('dark'),
  'dog.svg': petAvatar('DOG', 'dark'),
  'cat.svg': petAvatar('CAT', 'dark'),
  'bunny.svg': petAvatar('OTHER', 'dark'),
  'dog-light.svg': petAvatar('DOG', 'light'),
  'cat-light.svg': petAvatar('CAT', 'light'),
  'bunny-light.svg': petAvatar('OTHER', 'light'),
};
for (const [name, svg] of Object.entries(files)) {
  writeFileSync(join(out, name), `${svg.replace(/\n\s*/g, '\n').trim()}\n`);
}
console.log(`Wrote ${Object.keys(files).length} files to public/art`);
