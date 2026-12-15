import { z } from 'zod';

import { DOSE_STATUSES, RECURRENCE_KINDS, SPECIES } from './domain';

/** Local wall-clock time, 24h "HH:mm". Recurrence is never stored as fixed UTC (PRD §13). */
export const localTimeSchema = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Use HH:mm (24h)');

/** IANA timezone identifier such as "Asia/Dhaka". */
export const timezoneSchema = z.string().min(1).max(64);

export const createPetSchema = z.object({
  name: z.string().trim().min(1).max(80),
  species: z.enum(SPECIES),
  birthDate: z.iso.date().optional(),
  notes: z.string().max(2000).optional(),
});
export type CreatePetInput = z.infer<typeof createPetSchema>;

export const createScheduleSchema = z.object({
  timezone: timezoneSchema,
  times: z.array(localTimeSchema).min(1).max(12),
  recurrence: z.discriminatedUnion('kind', [
    z.object({ kind: z.literal(RECURRENCE_KINDS[0]) }),
    z.object({
      kind: z.literal(RECURRENCE_KINDS[1]),
      /** 0 = Sunday … 6 = Saturday */
      weekdays: z.array(z.number().int().min(0).max(6)).min(1).max(7),
    }),
    z.object({ kind: z.literal(RECURRENCE_KINDS[2]), everyNDays: z.number().int().min(2).max(90) }),
  ]),
  startDate: z.iso.date(),
  endDate: z.iso.date().optional(),
});
export type CreateScheduleInput = z.infer<typeof createScheduleSchema>;

/** Body of POST /v1/dose-events. The Idempotency-Key header carries the client-generated UUID. */
export const recordDoseEventSchema = z.object({
  medicationId: z.uuid(),
  scheduleId: z.uuid().optional(),
  scheduledForUtc: z.iso.datetime(),
  status: z.enum(DOSE_STATUSES),
  note: z.string().max(1000).optional(),
});
export type RecordDoseEventInput = z.infer<typeof recordDoseEventSchema>;
