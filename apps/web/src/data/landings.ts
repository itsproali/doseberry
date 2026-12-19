/**
 * SEO landing pages, one per search intent (keyword research: docs/store-listing.md). Care and
 * product information only: never dosing advice.
 */
export type Landing = {
  slug: string;
  /** <title> without the brand; keep the main keyword first. */
  title: string;
  description: string;
  eyebrow: string;
  heading: string;
  lede: string;
  mockup: 'today' | 'reminder' | 'history';
  /** Illustration from public/art (exported from the app's art) and its alt text. */
  art: { src: string; alt: string };
  benefits: { title: string; body: string }[];
  /** Optional comparison table: rows of [need, Doseberry, alternative…]. */
  comparison?: { columns: string[]; rows: string[][] };
  faqs: { q: string; a: string }[];
  /** Blog posts to link (ids). */
  related: string[];
};

export const LANDINGS: Landing[] = [
  {
    slug: 'dog-medication-reminder',
    title: 'Dog medication reminder app',
    description:
      'A dog medication reminder that the whole household shares: reminders for every pill, one-tap logging and a history of who gave each dose.',
    eyebrow: 'For dogs',
    heading: 'The dog medication reminder your whole family can use',
    lede: 'Daily pills, twice-a-day antibiotics, monthly heartworm prevention: Doseberry reminds everyone who walks, feeds and cares for your dog, and shows who already gave the dose.',
    mockup: 'today',
    art: { src: '/art/dog.svg', alt: 'Illustrated happy dog' },
    benefits: [
      {
        title: 'Every schedule a dog needs',
        body: 'Daily, twice or three times a day, on chosen weekdays, or every few days for monthly preventatives. Reminders follow daylight saving and work offline.',
      },
      {
        title: 'No more double doses',
        body: 'Whoever gives the pill taps Given, and everyone sees it. If two people tap, only the first counts.',
      },
      {
        title: 'Dog walkers and sitters included',
        body: 'Invite up to five caregivers with a link. They get the reminders on their own phone; you can remove them when the job is done.',
      },
      {
        title: 'Ready for the vet',
        body: 'A full history per dog with missed doses marked. Export it before a check-up.',
      },
    ],
    faqs: [
      {
        q: 'Can I track more than one dog?',
        a: 'Yes. Add as many pets as you like, each with their own medications and schedules. Today shows every dose due across your household.',
      },
      {
        q: 'Does Doseberry tell me how much to give my dog?',
        a: 'No. You copy the strength and instructions from your vet’s label. Doseberry reminds you and keeps the log; it never suggests doses.',
      },
      {
        q: 'What about monthly flea, tick or heartworm prevention?',
        a: 'Choose “every few days” and set the interval your vet prescribed (up to 90 days). Everyone in the household gets the reminder.',
      },
    ],
    related: ['monthly-preventatives-reminders', 'share-pet-medication-schedule'],
  },
  {
    slug: 'cat-medication-reminder',
    title: 'Cat medication reminder app',
    description:
      'Reminders for your cat’s pills, liquids and insulin, shared with everyone at home, with a history of every dose so nobody gives it twice.',
    eyebrow: 'For cats',
    heading: 'Cat medication reminders that keep everyone in sync',
    lede: 'Thyroid pills, insulin twice a day, a course of antibiotics: Doseberry reminds whoever is home, and the whole household sees the moment a dose is given.',
    mockup: 'reminder',
    art: { src: '/art/cat.svg', alt: 'Illustrated happy cat' },
    benefits: [
      {
        title: 'Twice-a-day schedules made easy',
        body: 'Set the times from your vet’s instructions. Reminders arrive on time, even across daylight saving changes and while you’re offline.',
      },
      {
        title: 'Log it from the notification',
        body: 'Tap Given or Skip right on the reminder, without opening the app. Perfect when you’re still holding the cat.',
      },
      {
        title: 'Know if it came back out',
        body: 'Add a note to any dose (“spat it out, vet says skip”) so the next person knows exactly what happened.',
      },
      {
        title: 'Private on the lock screen',
        body: 'Hide pet and medication names in notifications if you prefer: reminders then just say “Dose reminder”.',
      },
    ],
    faqs: [
      {
        q: 'Can I use Doseberry for my diabetic cat’s insulin?',
        a: 'Yes, as a reminder and log: set the injection times your vet gave you. Doseberry doesn’t calculate or adjust insulin doses; follow your vet’s plan.',
      },
      {
        q: 'Does it work if my cat sitter has an iPhone and I have Android?',
        a: 'Yes. Doseberry runs on both, and everyone in the household shares the same reminders and log.',
      },
      {
        q: 'Is it free?',
        a: 'Yes, Doseberry is free while it’s in alpha testing.',
      },
    ],
    related: ['how-to-give-a-cat-a-pill', 'medication-log-before-vet-visit'],
  },
  {
    slug: 'shared-pet-care',
    title: 'Shared pet care app for families and sitters',
    description:
      'Share your pet’s medication schedule with your partner, kids, family or pet sitter. Everyone gets the reminder; everyone sees who gave each dose.',
    eyebrow: 'Shared care',
    heading: 'One pet, many helpers, one shared log',
    lede: 'When several people look after the same pet, the question isn’t only “did we forget?” It’s also “did someone already give it?” Doseberry answers both, instantly.',
    mockup: 'history',
    art: {
      src: '/art/family-care-circle.svg',
      alt: 'Two caregivers and a dog connected by a heart',
    },
    benefits: [
      {
        title: 'Invite with a link',
        body: 'Send an invite by message or email. It works once and expires after 7 days. Up to five caregivers per household.',
      },
      {
        title: 'Clear roles',
        body: 'The owner sets up pets, medications and times. Caregivers see everything and log doses, without changing the plan.',
      },
      {
        title: 'Everyone sees it at once',
        body: 'A dose logged on one phone shows on all the others, with the name of who gave it and when.',
      },
      {
        title: 'Hand over and take back',
        body: 'Add the pet sitter for the holiday and remove them when you’re home. Their history entries stay in the log.',
      },
    ],
    faqs: [
      {
        q: 'Can caregivers change the medication or schedule?',
        a: 'No. Only the household owner can add or change pets, medications and times. Caregivers can see and log every dose.',
      },
      {
        q: 'What happens if two people log the same dose?',
        a: 'Only the first report counts. The second person sees who already logged it, so the pet doesn’t get it twice.',
      },
      {
        q: 'Do caregivers see my email address?',
        a: 'Members of a household can see each other’s email addresses so you know who’s who. Nobody outside your household can.',
      },
    ],
    related: ['share-pet-medication-schedule', 'monthly-preventatives-reminders'],
  },
  {
    slug: 'pet-medication-tracker',
    title: 'Pet medication tracker vs paper charts and alarms',
    description:
      'Paper chart, phone alarm, group chat or a pet medication tracker? An honest comparison for households that share a pet’s medication.',
    eyebrow: 'Compare',
    heading: 'Pet medication tracker, paper chart or phone alarm?',
    lede: 'All of them can work. What matters is whether everyone who gives medication can see, at any moment, what’s due and what’s already been given.',
    mockup: 'today',
    art: { src: '/art/dog-cat-bunny.svg', alt: 'Illustrated dog, cat and rabbit' },
    benefits: [
      {
        title: 'Paper chart on the fridge',
        body: 'Free and simple. Works when everyone is home and remembers to tick it, but you can’t check it from work, and it doesn’t remind anyone.',
      },
      {
        title: 'Phone alarms',
        body: 'Reliable for one person. Nobody else knows whether you gave the dose, and a dismissed alarm looks the same as a given dose.',
      },
      {
        title: 'Family group chat',
        body: 'Everyone sees messages, but the “gave it!” message gets buried, and there’s no reminder or history for the vet.',
      },
      {
        title: 'A shared medication tracker',
        body: 'Reminders for everyone, one tap to log, an instant shared status and a history. It needs a phone, and a few minutes to set up.',
      },
    ],
    comparison: {
      columns: ['', 'Doseberry', 'Paper chart', 'Phone alarm', 'Group chat'],
      rows: [
        ['Reminds you when a dose is due', 'Yes', 'No', 'Yes', 'No'],
        ['Shows who gave it and when', 'Yes', 'If written', 'No', 'Sometimes'],
        ['Visible to everyone, anywhere', 'Yes', 'At home only', 'No', 'Yes'],
        ['Prevents double doses', 'Yes', 'Partly', 'No', 'Partly'],
        ['History for the vet', 'Yes, exportable', 'Until it’s thrown away', 'No', 'Hard to find'],
        ['Works offline', 'Yes', 'Yes', 'Yes', 'No'],
        ['Cost', 'Free (alpha)', 'Free', 'Free', 'Free'],
      ],
    },
    faqs: [
      {
        q: 'I only have one pet and live alone. Do I need a tracker?',
        a: 'Maybe not. A phone alarm and a paper log can be enough. A tracker helps most when several people share the care or your pet takes several medications.',
      },
      {
        q: 'Is my data private?',
        a: 'Yes. No ads, no selling data, names hidden from analytics. You can export or delete everything from the app.',
      },
    ],
    related: ['share-pet-medication-schedule', 'medication-log-before-vet-visit'],
  },
];
