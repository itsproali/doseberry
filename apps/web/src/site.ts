/** Facts the whole site repeats. Change them here, not in pages. */
export const SITE = {
  name: 'Doseberry',
  url: 'https://doseberry.mdali.dev',
  tagline: 'Pet medication reminders for the whole household',
  description:
    'Doseberry reminds you when your pet’s medication is due, lets everyone in the household log a dose with one tap, and keeps a shared history so nobody gives a dose twice.',
  /** Android package and iOS bundle id; also in assetlinks.json and apple-app-site-association. */
  androidPackage: 'com.doseberry.app',
  /** The one address for everything: support, privacy, deletion requests and app emails. */
  supportEmail: 'doseberry@mdali.dev',
  /**
   * Google Play listing or testing opt-in link. While unset the site offers "Join the alpha"
   * by email instead of a store button.
   */
  playStoreUrl: null as string | null,
  /** App Store listing or TestFlight public link (https://testflight.apple.com/join/…). */
  appStoreUrl: null as string | null,
  /**
   * The API the website's forms and /admin call (Render, behind this custom domain). Override at
   * build time with PUBLIC_API_URL, e.g. the onrender.com URL before the domain is set up.
   */
  apiUrl:
    (import.meta.env.PUBLIC_API_URL as string | undefined) ?? 'https://api.doseberry.mdali.dev/v1',
  /** Date shown on the privacy policy and terms. Bump it when either changes. */
  legalUpdated: '18 December 2026',
} as const;

export const ALPHA_MAILTO = `mailto:${SITE.supportEmail}?subject=${encodeURIComponent('Doseberry alpha')}&body=${encodeURIComponent('Hi! I’d like to test Doseberry. My phone (Android or iPhone): \nThe Google account (Android) or Apple ID email (iPhone) I’d test with: ')}`;
