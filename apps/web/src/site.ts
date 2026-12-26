/** Facts the whole site repeats. Change them here, not in pages. */
export const SITE = {
  name: 'Doseberry',
  url: 'https://doseberry.mdali.dev',
  /** Home page <title> after the brand. Main keyword first. */
  tagline: 'Pet Medication Reminder App for Dogs & Cats',
  /** Default meta description, about 155 characters. */
  description:
    'Free pet medication reminder app for dogs and cats. Reminders for every dose, one-tap logging and a shared history, so your family never misses or doubles a dose.',
  /** One-sentence definition, written to be quoted by search and AI answers. */
  definition:
    'Doseberry is a free pet medication reminder app for iPhone and Android. It reminds everyone who cares for your pet, logs each dose in one tap, and prevents double doses.',
  /** Android package and iOS bundle id; also in assetlinks.json and apple-app-site-association. */
  androidPackage: 'com.doseberry.app',
  /** The one address for everything: support, privacy, deletion requests and app emails. */
  supportEmail: 'doseberry@mdali.dev',
  /**
   * Google Play listing or testing opt-in link. While unset the site offers "Join the alpha"
   * by email instead of a store button.
   */
  playStoreUrl: null as string | null,
  /**
   * Google Play closed test, used while playStoreUrl is unset: the Google Group testers join, then
   * the opt-in page. The store buttons open a popup with both steps.
   */
  playTesting: {
    groupUrl: 'https://groups.google.com/g/doseberry-testers',
    optInUrl: 'https://play.google.com/apps/testing/com.doseberry.app',
  } as { groupUrl: string; optInUrl: string } | null,
  /** App Store listing. No country in the path, so Apple opens each visitor's own store. */
  appStoreUrl: 'https://apps.apple.com/app/doseberry-pet-medication/id6849749943' as string | null,
  /**
   * The API the website's forms and /admin call: the doseberry app on the platform server
   * (../platform-server), which serves every app from api.mdali.dev/v1/<app>. Override at build time with PUBLIC_API_URL,
   * e.g. http://localhost:8080/v1/doseberry in development.
   */
  apiUrl:
    (import.meta.env.PUBLIC_API_URL as string | undefined) ?? 'https://api.mdali.dev/v1/doseberry',
  /**
   * Google Analytics 4 measurement id (G-…, public). Set PUBLIC_GA_MEASUREMENT_ID at build time.
   * Unset = no analytics and no cookie banner. Loads only after the visitor accepts.
   */
  gaMeasurementId: (import.meta.env.PUBLIC_GA_MEASUREMENT_ID as string | undefined) || null,
  /** Dates shown on the privacy policy and the terms. Bump each one when its page changes. */
  privacyUpdated: '20 December 2026',
  termsUpdated: '24 December 2026',
} as const;

export const ALPHA_MAILTO = `mailto:${SITE.supportEmail}?subject=${encodeURIComponent('Doseberry alpha')}&body=${encodeURIComponent('Hi! I’d like to test Doseberry. My phone (Android or iPhone): \nThe Google account (Android) or Apple ID email (iPhone) I’d test with: ')}`;
