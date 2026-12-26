/**
 * Builds /llms.txt and /llms-full.txt (https://llmstxt.org): a plain Markdown map of the site
 * for AI assistants and answer engines, from the same data the pages use.
 */
import { HOME_FAQS } from '../data/faq';
import { LANDINGS } from '../data/landings';
import { SITE } from '../site';
import { getPosts, postUrl } from './blog';

const abs = (path: string) => new URL(path, SITE.url).href;

const KEY_FACTS = [
  'Platforms: iPhone (on the App Store) and Android (Google Play closed test: join https://groups.google.com/g/doseberry-testers, then opt in at https://play.google.com/apps/testing/com.doseberry.app).',
  'Price: free, no ads.',
  'Pets: dogs, cats, rabbits and any other pet; unlimited pets per household.',
  'Sharing: a household of up to six people (owner plus five caregivers) invited by link.',
  'Schedules: several times a day, chosen weekdays, or every N days (up to every 90 days); follows time zones and daylight saving.',
  'Logging: one tap on Given or Skip, also from the notification; the first tap wins, so a dose cannot be logged twice.',
  'History: every dose with who logged it and when, missed doses marked, exportable before a vet visit.',
  'Offline: reminders fire without signal; offline logs sync later.',
  'Privacy: no ads, data never sold, analytics never see pet names, medications or notes; lock-screen reminders can hide names.',
  'Not veterinary advice: Doseberry never suggests doses; users copy instructions from the vet’s label.',
];

export async function buildLlmsTxt(full: boolean): Promise<string> {
  const posts = await getPosts();
  const lines: string[] = [
    `# ${SITE.name}`,
    '',
    `> ${SITE.definition}`,
    '',
    '## Key facts',
    '',
    ...KEY_FACTS.map((f) => `- ${f}`),
    '',
    '## Pages',
    '',
    `- [Home](${abs('/')}): what Doseberry does, interactive demo and FAQ`,
    ...LANDINGS.map((l) => `- [${l.title}](${abs(`/${l.slug}`)}): ${l.description}`),
    `- [Help & FAQ](${abs('/support')}): reminders, caregivers, offline use, account help and contact`,
    `- [Privacy policy](${abs('/privacy')}): what data is collected and why`,
    `- [What’s new](${abs('/changelog')}): release notes`,
    '',
    '## Blog',
    '',
    ...posts.map((p) => `- [${p.data.title}](${abs(postUrl(p))}): ${p.data.description}`),
    '',
    '## FAQ',
    '',
    ...HOME_FAQS.flatMap((f) => [`### ${f.q}`, '', f.a, '']),
    '## Contact',
    '',
    `- Email: ${SITE.supportEmail}`,
    `- Full text for AI tools: ${abs('/llms-full.txt')}`,
    '',
  ];

  if (full) {
    for (const l of LANDINGS) {
      lines.push(`---`, '', `# ${l.heading}`, '', `Source: ${abs(`/${l.slug}`)}`, '', l.lede, '');
      for (const b of l.benefits) lines.push(`## ${b.title}`, '', b.body, '');
      for (const f of l.faqs) lines.push(`### ${f.q}`, '', f.a, '');
    }
    for (const p of posts) {
      lines.push(
        '---',
        '',
        `# ${p.data.title}`,
        '',
        `Source: ${abs(postUrl(p))} · Published ${p.data.pubDate.toISOString().slice(0, 10)}`,
        '',
        (p.body ?? '').trim(),
        '',
      );
    }
  }
  return lines.join('\n');
}
