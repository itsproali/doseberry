/** "What's new" entries, newest first. Add one for every release users can notice. */
export type ChangelogEntry = {
  date: string;
  version?: string;
  title: string;
  items: string[];
};

export const CHANGELOG: ChangelogEntry[] = [
  {
    date: '2026-12-26',
    version: '1.0.1',
    title: 'Undo, and a tap you can feel',
    items: [
      'Tapped Given or Skip by mistake? Undo it from Today for a few seconds after.',
      'A light buzz confirms Given and Skip.',
      'Marking a dose no longer flickers, and Android screens open faster.',
    ],
  },
  {
    date: '2026-12-24',
    version: '1.0.0',
    title: 'Doseberry is on the App Store',
    items: [
      'Download Doseberry for iPhone from the App Store. It’s free.',
      'Android is still in alpha testing. Email us to join.',
    ],
  },
  {
    date: '2026-12-19',
    title: 'Blog, help forms and a nudge to rate',
    items: [
      'New blog with guides on giving medication, shared care and vet visits.',
      'Request account deletion or ask for help right from the website, without email.',
      'After a good run of doses, the app may ask once for a store rating. Never after a skipped dose.',
    ],
  },
  {
    date: '2026-12-18',
    title: 'Sign in with Apple and Google',
    items: [
      'Continue with Apple (iPhone) or Google instead of a password.',
      'Accounts that use Apple or Google can still be deleted from the app at any time.',
    ],
  },
  {
    date: '2026-12-17',
    version: '1.0.0 (alpha)',
    title: 'Doseberry alpha for Android and iPhone',
    items: [
      'Reminders daily, on chosen weekdays or every few days, several times a day.',
      'Tap Given or Skip from the notification. Time-sensitive reminders on iPhone.',
      'Invite up to five caregivers with a link; everyone sees who gave each dose.',
      'Works offline: reminders fire and doses are logged, then synced when you’re back online.',
      'History per pet with missed doses and corrections, plus data export and account deletion.',
    ],
  },
];
