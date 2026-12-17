/** Facts the whole site repeats. Change them here, not in pages. */
export const SITE = {
  name: 'Doseberry',
  url: 'https://doseberry.mdali.dev',
  tagline: 'Pet medication reminders for the whole household',
  description:
    'Doseberry reminds you when your pet’s medication is due, lets everyone in the household log a dose with one tap, and keeps a shared history so nobody gives a dose twice.',
  /** Android package, also used by the invite page and assetlinks.json. */
  androidPackage: 'com.doseberry.app',
  /** Inbox for support, privacy and deletion requests. */
  supportEmail: 'support@doseberry.mdali.dev',
  /**
   * Google Play listing or testing opt-in link. While unset the site offers "Join the alpha"
   * by email instead of a store button.
   */
  playStoreUrl: null as string | null,
  /** Date shown on the privacy policy and terms. Bump it when either changes. */
  legalUpdated: '16 December 2026',
} as const;

export const ALPHA_MAILTO = `mailto:${SITE.supportEmail}?subject=${encodeURIComponent('Doseberry alpha')}&body=${encodeURIComponent('Hi! I’d like to test Doseberry on Android. The Google account I use on Play is: ')}`;
