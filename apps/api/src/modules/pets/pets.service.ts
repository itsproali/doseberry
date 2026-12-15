import { type Pet, createPetSchema, updatePetSchema } from '@doseberry/shared';
import { z } from 'zod';

import type { PrismaClient } from '../../db/prisma';
import type { Pet as PetRow } from '../../generated/prisma/client';
import { AppError } from '../../lib/errors';
import { notFound, requireMembership } from '../households/access';

/** "YYYY-MM-DD" ↔ a UTC-midnight Date for Postgres `date` columns. */
const toDateOnly = (value: string) => new Date(`${value}T00:00:00.000Z`);
const fromDateOnly = (value: Date) => value.toISOString().slice(0, 10);

const listQuerySchema = z.object({
  includeArchived: z
    .enum(['true', 'false'])
    .optional()
    .transform((v) => v === 'true'),
});

export function toPet(row: PetRow): Pet {
  return {
    id: row.id,
    householdId: row.householdId,
    name: row.name,
    species: row.species,
    birthDate: row.birthDate ? fromDateOnly(row.birthDate) : null,
    notes: row.notes,
    archivedAt: row.archivedAt?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

const petNotFound = () => notFound('Pet not found');

export function createPetsService({ prisma }: { prisma: PrismaClient }) {
  /** Loads a pet the user can see; other households' pets are indistinguishable from missing. */
  async function loadPet(userId: string, petId: string, options: { owner?: boolean } = {}) {
    const pet = await prisma.pet.findUnique({ where: { id: petId } });
    if (!pet) throw petNotFound();
    try {
      await requireMembership(prisma, userId, pet.householdId, {
        role: options.owner ? 'OWNER' : undefined,
      });
    } catch (err) {
      // Not a member: same answer as a missing pet. Owner-only failures stay 403.
      if (err instanceof AppError && err.status === 404) throw petNotFound();
      throw err;
    }
    return pet;
  }

  return {
    async list(userId: string, householdId: string, query: unknown): Promise<Pet[]> {
      const { includeArchived } = listQuerySchema.parse(query);
      await requireMembership(prisma, userId, householdId);
      const pets = await prisma.pet.findMany({
        where: { householdId, ...(includeArchived ? {} : { archivedAt: null }) },
        orderBy: [{ archivedAt: { sort: 'asc', nulls: 'first' } }, { createdAt: 'asc' }],
      });
      return pets.map(toPet);
    },

    async create(userId: string, householdId: string, body: unknown): Promise<Pet> {
      const input = createPetSchema.parse(body);
      await requireMembership(prisma, userId, householdId, { role: 'OWNER' });
      const pet = await prisma.pet.create({
        data: {
          householdId,
          name: input.name,
          species: input.species,
          birthDate: input.birthDate ? toDateOnly(input.birthDate) : null,
          notes: input.notes || null,
        },
      });
      return toPet(pet);
    },

    async get(userId: string, petId: string): Promise<Pet> {
      return toPet(await loadPet(userId, petId));
    },

    async update(userId: string, petId: string, body: unknown): Promise<Pet> {
      const input = updatePetSchema.parse(body);
      const pet = await loadPet(userId, petId, { owner: true });
      const updated = await prisma.pet.update({
        where: { id: pet.id },
        data: {
          name: input.name,
          species: input.species,
          birthDate:
            input.birthDate === undefined
              ? undefined
              : input.birthDate === null
                ? null
                : toDateOnly(input.birthDate),
          notes: input.notes === undefined ? undefined : input.notes || null,
        },
      });
      return toPet(updated);
    },

    /** Archives rather than deletes, so medication and dose history stays readable (PRD §8). */
    async archive(userId: string, petId: string): Promise<void> {
      const pet = await loadPet(userId, petId, { owner: true });
      if (pet.archivedAt) return;
      await prisma.pet.update({ where: { id: pet.id }, data: { archivedAt: new Date() } });
    },

    async restore(userId: string, petId: string): Promise<Pet> {
      const pet = await loadPet(userId, petId, { owner: true });
      const updated = await prisma.pet.update({
        where: { id: pet.id },
        data: { archivedAt: null },
      });
      return toPet(updated);
    },
  };
}

export type PetsService = ReturnType<typeof createPetsService>;
