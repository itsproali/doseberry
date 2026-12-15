import { z } from 'zod';

import { DOSE_STATUSES } from './domain';

/** Body of POST /v1/dose-events. The Idempotency-Key header carries the client-generated UUID. */
export const recordDoseEventSchema = z.object({
  medicationId: z.uuid(),
  scheduleId: z.uuid().optional(),
  scheduledForUtc: z.iso.datetime(),
  status: z.enum(DOSE_STATUSES),
  note: z.string().max(1000).optional(),
});
export type RecordDoseEventInput = z.infer<typeof recordDoseEventSchema>;
