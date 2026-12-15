import { z } from 'zod';

import { SPECIES, type Species } from './domain';

const petNameSchema = z
  .string()
  .trim()
  .min(1, 'Enter your pet’s name')
  .max(60, 'Use at most 60 characters');

/** "YYYY-MM-DD", not in the future (one day of slack for time zones ahead of UTC). */
const birthDateSchema = z.iso.date('Use a valid date').refine((value) => {
  const tomorrow = new Date();
  tomorrow.setUTCDate(tomorrow.getUTCDate() + 1);
  return value <= tomorrow.toISOString().slice(0, 10);
}, 'Birth date can’t be in the future');

const notesSchema = z.string().trim().max(1000, 'Use at most 1000 characters');

export const createPetSchema = z.object({
  name: petNameSchema,
  species: z.enum(SPECIES),
  birthDate: birthDateSchema.optional(),
  notes: notesSchema.optional(),
});
export type CreatePetInput = z.input<typeof createPetSchema>;

/** PATCH body: send only what changes; null clears an optional field. */
export const updatePetSchema = z
  .object({
    name: petNameSchema,
    species: z.enum(SPECIES),
    birthDate: birthDateSchema.nullable(),
    notes: notesSchema.nullable(),
  })
  .partial()
  .refine((value) => Object.keys(value).length > 0, 'Nothing to update');
export type UpdatePetInput = z.input<typeof updatePetSchema>;

export type Pet = {
  id: string;
  householdId: string;
  name: string;
  species: Species;
  birthDate: string | null;
  notes: string | null;
  archivedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export const SPECIES_LABELS: Record<Species, string> = {
  DOG: 'Dog',
  CAT: 'Cat',
  OTHER: 'Other',
};

/** Whole years and months between a birth date and today, e.g. "3 yrs" or "7 mos". */
export function describeAge(birthDate: string, today = new Date()): string {
  const [y, m, d] = birthDate.split('-').map(Number);
  let months = (today.getFullYear() - y) * 12 + (today.getMonth() + 1 - m);
  if (today.getDate() < d) months -= 1;
  if (months < 1) return 'Under 1 mo';
  if (months < 12) return `${months} mo${months === 1 ? '' : 's'}`;
  const years = Math.floor(months / 12);
  return `${years} yr${years === 1 ? '' : 's'}`;
}
