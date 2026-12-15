import { z } from 'zod';

import type { Schedule } from './schedules';

/** Common forms, offered as quick choices. Medication details are always user-entered (PRD §8). */
export const MEDICATION_FORMS = [
  'TABLET',
  'CAPSULE',
  'CHEWABLE',
  'LIQUID',
  'DROPS',
  'INJECTION',
  'TOPICAL',
  'OTHER',
] as const;
export type MedicationForm = (typeof MEDICATION_FORMS)[number];

export const MEDICATION_FORM_LABELS: Record<MedicationForm, string> = {
  TABLET: 'Tablet',
  CAPSULE: 'Capsule',
  CHEWABLE: 'Chewable',
  LIQUID: 'Liquid',
  DROPS: 'Drops',
  INJECTION: 'Injection',
  TOPICAL: 'Topical',
  OTHER: 'Other',
};

/** Shown wherever instructions are entered or read. The app never gives dosing advice. */
export const VET_LABEL_PROMPT =
  'Follow your veterinarian’s label and instructions. Doseberry keeps your routine organised; it doesn’t give medical or dosing advice.';

const nameSchema = z
  .string()
  .trim()
  .min(1, 'Enter the medication’s name')
  .max(80, 'Use at most 80 characters');

const strengthSchema = z.string().trim().max(40, 'Use at most 40 characters');

const instructionsSchema = z
  .string()
  .trim()
  .min(1, 'Copy the instructions from your vet’s label')
  .max(2000, 'Use at most 2000 characters');

const notesSchema = z.string().trim().max(1000, 'Use at most 1000 characters');

const dateSchema = z.iso.date('Use a valid date');

const medicationFields = {
  name: nameSchema,
  strength: strengthSchema,
  form: z.enum(MEDICATION_FORMS, 'Choose a form'),
  instructions: instructionsSchema,
  notes: notesSchema,
  startDate: dateSchema,
  endDate: dateSchema,
};

const endAfterStart = (value: { startDate?: string; endDate?: string | null }) =>
  !value.startDate || !value.endDate || value.endDate >= value.startDate;
const endAfterStartIssue = {
  message: 'End date must be on or after the start date',
  path: ['endDate'],
};

export const createMedicationSchema = z
  .object({
    name: medicationFields.name,
    strength: medicationFields.strength.optional(),
    form: medicationFields.form.optional(),
    instructions: medicationFields.instructions,
    notes: medicationFields.notes.optional(),
    startDate: medicationFields.startDate,
    endDate: medicationFields.endDate.optional(),
  })
  .refine(endAfterStart, endAfterStartIssue);
export type CreateMedicationInput = z.input<typeof createMedicationSchema>;

/** PATCH body: send only what changes; null clears an optional field. */
export const updateMedicationSchema = z
  .object({
    name: medicationFields.name,
    strength: medicationFields.strength.nullable(),
    form: medicationFields.form.nullable(),
    instructions: medicationFields.instructions,
    notes: medicationFields.notes.nullable(),
    startDate: medicationFields.startDate,
    endDate: medicationFields.endDate.nullable(),
  })
  .partial()
  .refine((value) => Object.keys(value).length > 0, 'Nothing to update')
  .refine(endAfterStart, endAfterStartIssue);
export type UpdateMedicationInput = z.input<typeof updateMedicationSchema>;

export type Medication = {
  id: string;
  householdId: string;
  petId: string;
  name: string;
  strength: string | null;
  form: MedicationForm | null;
  instructions: string;
  notes: string | null;
  startDate: string;
  endDate: string | null;
  archivedAt: string | null;
  createdAt: string;
  updatedAt: string;
  /** Active schedules only. */
  schedules: Schedule[];
};

/** "50 mg · Tablet", or null when neither is set. */
export function describeMedicationDose(
  medication: Pick<Medication, 'strength' | 'form'>,
): string | null {
  const parts = [
    medication.strength,
    medication.form ? MEDICATION_FORM_LABELS[medication.form] : null,
  ];
  const text = parts.filter(Boolean).join(' · ');
  return text || null;
}

/** Stable error codes for medication and schedule endpoints. */
export const MEDICATION_ERROR_CODES = {
  /** The pet (or medication) is archived; restore it before adding to it. */
  ARCHIVED: 'ARCHIVED',
  /** The schedule version was replaced or turned off; edit the current one. */
  INACTIVE: 'INACTIVE',
} as const;
