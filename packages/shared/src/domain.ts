/**
 * Domain vocabulary shared by the mobile app and the API.
 * Keep this file free of runtime dependencies on React Native or Node APIs.
 */

export const HOUSEHOLD_ROLES = ['OWNER', 'CAREGIVER'] as const;
export type HouseholdRole = (typeof HOUSEHOLD_ROLES)[number];

/** Outcomes a person can report. "Overdue" is never stored: it is inferred at read time. */
export const DOSE_STATUSES = ['GIVEN', 'SKIPPED'] as const;
export type DoseStatus = (typeof DOSE_STATUSES)[number];

/** Recurrence kinds supported in the MVP (PRD §6). */
export const RECURRENCE_KINDS = ['DAILY', 'WEEKDAYS', 'INTERVAL'] as const;
export type RecurrenceKind = (typeof RECURRENCE_KINDS)[number];

export const SPECIES = ['DOG', 'CAT', 'OTHER'] as const;
export type Species = (typeof SPECIES)[number];
