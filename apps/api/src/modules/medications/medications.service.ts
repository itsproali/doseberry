import {
  MEDICATION_ERROR_CODES,
  type Medication,
  createMedicationSchema,
  updateMedicationSchema,
} from '@doseberry/shared';
import { z } from 'zod';

import type { PrismaClient } from '../../db/prisma';
import type {
  Medication as MedicationRow,
  MedicationSchedule as ScheduleRow,
} from '../../generated/prisma/client';
import { fromDateOnly, toDateOnly } from '../../lib/dates';
import { AppError } from '../../lib/errors';
import { notFound, requireAccessTo } from '../households/access';
import { toSchedule } from '../schedules/schedules.service';

const listQuerySchema = z.object({
  includeArchived: z
    .enum(['true', 'false'])
    .optional()
    .transform((v) => v === 'true'),
});

const petNotFound = () => notFound('Pet not found');
const medicationNotFound = () => notFound('Medication not found');

/** Only active schedules travel with a medication; old versions are for history. */
const activeSchedules = {
  schedules: { where: { active: true }, orderBy: { createdAt: 'asc' } },
} as const;

export function toMedication(
  row: MedicationRow & { schedules: ScheduleRow[] },
  now = new Date(),
): Medication {
  return {
    id: row.id,
    householdId: row.householdId,
    petId: row.petId,
    name: row.name,
    strength: row.strength,
    form: row.form as Medication['form'],
    instructions: row.instructions,
    notes: row.notes,
    startDate: fromDateOnly(row.startDate),
    endDate: row.endDate ? fromDateOnly(row.endDate) : null,
    archivedAt: row.archivedAt?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    schedules: row.schedules.map((s) => toSchedule(s, row, now)),
  };
}

const optionalText = (value: string | null | undefined) =>
  value === undefined ? undefined : value || null;

export function createMedicationsService({ prisma }: { prisma: PrismaClient }) {
  async function loadPet(userId: string, petId: string, owner = false) {
    const pet = await prisma.pet.findUnique({ where: { id: petId } });
    if (!pet) throw petNotFound();
    await requireAccessTo(prisma, userId, pet.householdId, petNotFound, { owner });
    return pet;
  }

  async function loadMedication(userId: string, medicationId: string, owner = false) {
    const medication = await prisma.medication.findUnique({
      where: { id: medicationId },
      include: activeSchedules,
    });
    if (!medication) throw medicationNotFound();
    await requireAccessTo(prisma, userId, medication.householdId, medicationNotFound, { owner });
    return medication;
  }

  return {
    async list(userId: string, petId: string, query: unknown): Promise<Medication[]> {
      const { includeArchived } = listQuerySchema.parse(query);
      await loadPet(userId, petId);
      const rows = await prisma.medication.findMany({
        where: { petId, ...(includeArchived ? {} : { archivedAt: null }) },
        include: activeSchedules,
        orderBy: [{ archivedAt: { sort: 'asc', nulls: 'first' } }, { createdAt: 'asc' }],
      });
      const now = new Date();
      return rows.map((row) => toMedication(row, now));
    },

    async create(userId: string, petId: string, body: unknown): Promise<Medication> {
      const input = createMedicationSchema.parse(body);
      const pet = await loadPet(userId, petId, true);
      if (pet.archivedAt) {
        throw new AppError(
          409,
          MEDICATION_ERROR_CODES.ARCHIVED,
          'This pet is archived. Restore it before adding medications.',
        );
      }
      const row = await prisma.medication.create({
        data: {
          householdId: pet.householdId,
          petId: pet.id,
          name: input.name,
          strength: input.strength || null,
          form: input.form ?? null,
          instructions: input.instructions,
          notes: input.notes || null,
          startDate: toDateOnly(input.startDate),
          endDate: input.endDate ? toDateOnly(input.endDate) : null,
        },
        include: activeSchedules,
      });
      return toMedication(row);
    },

    async get(userId: string, medicationId: string): Promise<Medication> {
      return toMedication(await loadMedication(userId, medicationId));
    },

    async update(userId: string, medicationId: string, body: unknown): Promise<Medication> {
      const input = updateMedicationSchema.parse(body);
      const current = await loadMedication(userId, medicationId, true);

      // Check the combined date range, since a PATCH may send only one end of it.
      const startDate = input.startDate ?? fromDateOnly(current.startDate);
      const endDate =
        input.endDate === undefined
          ? current.endDate && fromDateOnly(current.endDate)
          : input.endDate;
      if (endDate && endDate < startDate) {
        throw new z.ZodError([
          {
            code: 'custom',
            path: ['endDate'],
            message: 'End date must be on or after the start date',
            input: endDate,
          },
        ]);
      }

      const row = await prisma.medication.update({
        where: { id: current.id },
        data: {
          name: input.name,
          strength: optionalText(input.strength),
          form: input.form,
          instructions: input.instructions,
          notes: optionalText(input.notes),
          startDate: input.startDate ? toDateOnly(input.startDate) : undefined,
          endDate:
            input.endDate === undefined
              ? undefined
              : input.endDate
                ? toDateOnly(input.endDate)
                : null,
        },
        include: activeSchedules,
      });
      return toMedication(row);
    },

    /** Archives rather than deletes, so dose history stays readable (PRD §8). */
    async archive(userId: string, medicationId: string): Promise<void> {
      const medication = await loadMedication(userId, medicationId, true);
      if (medication.archivedAt) return;
      await prisma.medication.update({
        where: { id: medication.id },
        data: { archivedAt: new Date() },
      });
    },

    async restore(userId: string, medicationId: string): Promise<Medication> {
      const medication = await loadMedication(userId, medicationId, true);
      const row = await prisma.medication.update({
        where: { id: medication.id },
        data: { archivedAt: null },
        include: activeSchedules,
      });
      return toMedication(row);
    },
  };
}

export type MedicationsService = ReturnType<typeof createMedicationsService>;
