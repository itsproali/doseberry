-- Medication dates are calendar days from the vet's instructions, not instants.
-- Converted in place so any existing rows keep their dates.
ALTER TABLE "Medication" RENAME COLUMN "startAt" TO "startDate";
ALTER TABLE "Medication" RENAME COLUMN "endAt" TO "endDate";
ALTER TABLE "Medication" ALTER COLUMN "startDate" TYPE DATE USING ("startDate" AT TIME ZONE 'UTC')::date;
ALTER TABLE "Medication" ALTER COLUMN "endDate" TYPE DATE USING ("endDate" AT TIME ZONE 'UTC')::date;

-- Schedule versions: an edit saves a new row that points at the one it replaced.
ALTER TABLE "MedicationSchedule" ADD COLUMN "deactivatedAt" TIMESTAMPTZ(3),
ADD COLUMN "supersedesScheduleId" UUID;

-- CreateIndex
CREATE UNIQUE INDEX "MedicationSchedule_supersedesScheduleId_key" ON "MedicationSchedule"("supersedesScheduleId");

-- AddForeignKey
ALTER TABLE "MedicationSchedule" ADD CONSTRAINT "MedicationSchedule_supersedesScheduleId_fkey" FOREIGN KEY ("supersedesScheduleId") REFERENCES "MedicationSchedule"("id") ON DELETE SET NULL ON UPDATE CASCADE;
