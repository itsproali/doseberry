/** schema.org JSON-LD builders, so every page describes Doseberry the same way. */
import { SITE } from '../site';

type Json = Record<string, unknown>;

export const organizationSchema = (): Json => ({
  '@context': 'https://schema.org',
  '@type': 'Organization',
  '@id': `${SITE.url}/#organization`,
  name: SITE.name,
  url: SITE.url,
  logo: `${SITE.url}/icon-512.png`,
  email: SITE.supportEmail,
  contactPoint: {
    '@type': 'ContactPoint',
    email: SITE.supportEmail,
    contactType: 'customer support',
  },
});

export const websiteSchema = (): Json => ({
  '@context': 'https://schema.org',
  '@type': 'WebSite',
  '@id': `${SITE.url}/#website`,
  name: SITE.name,
  url: SITE.url,
  description: SITE.description,
  inLanguage: 'en',
  publisher: { '@id': `${SITE.url}/#organization` },
});

export const appSchema = (description: string = SITE.description): Json => ({
  '@context': 'https://schema.org',
  '@type': 'MobileApplication',
  '@id': `${SITE.url}/#app`,
  name: SITE.name,
  alternateName: 'Doseberry pet medication reminder',
  description,
  url: SITE.url,
  image: `${SITE.url}/og.png`,
  operatingSystem: 'Android, iOS',
  applicationCategory: 'LifestyleApplication',
  applicationSubCategory: 'Pet care',
  inLanguage: 'en',
  isAccessibleForFree: true,
  offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
  publisher: { '@id': `${SITE.url}/#organization` },
  featureList: [
    'Medication reminders for dogs, cats and other pets',
    'Several doses a day, chosen weekdays or every few days (up to every 90 days)',
    'One-tap Given or Skip from the notification',
    'Shared household with up to five caregivers',
    'Protection against double doses',
    'Dose history with missed doses marked, exportable for the vet',
    'Works offline and follows time zones and daylight saving',
    'Private lock-screen reminders',
  ],
});

export const faqSchema = (faqs: readonly { q: string; a: string }[]): Json => ({
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: faqs.map((f) => ({
    '@type': 'Question',
    name: f.q,
    acceptedAnswer: { '@type': 'Answer', text: f.a },
  })),
});

export const breadcrumbSchema = (items: readonly [name: string, path: string][]): Json => ({
  '@context': 'https://schema.org',
  '@type': 'BreadcrumbList',
  itemListElement: [['Home', '/'] as const, ...items].map(([name, path], i) => ({
    '@type': 'ListItem',
    position: i + 1,
    name,
    item: new URL(path, SITE.url).href,
  })),
});
