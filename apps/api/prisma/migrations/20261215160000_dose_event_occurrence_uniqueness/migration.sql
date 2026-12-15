-- AlterTable
ALTER TABLE "DoseEvent" ADD COLUMN     "firstForOccurrenceId" UUID;

-- CreateIndex
CREATE UNIQUE INDEX "DoseEvent_firstForOccurrenceId_key" ON "DoseEvent"("firstForOccurrenceId");

-- CreateIndex
CREATE INDEX "DoseEvent_scheduleId_scheduledForUtc_idx" ON "DoseEvent"("scheduleId", "scheduledForUtc");

-- AddForeignKey
ALTER TABLE "DoseEvent" ADD CONSTRAINT "DoseEvent_firstForOccurrenceId_fkey" FOREIGN KEY ("firstForOccurrenceId") REFERENCES "DoseOccurrence"("id") ON DELETE SET NULL ON UPDATE CASCADE;

