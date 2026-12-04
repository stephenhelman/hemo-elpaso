-- Door registration: who registered a household in person, and at which event. Additive and nullable.
ALTER TABLE "patients" ADD COLUMN "registeredByPatientId" TEXT;
ALTER TABLE "patients" ADD COLUMN "registeredAtEventId" TEXT;
ALTER TABLE "patients" ADD CONSTRAINT "patients_registeredByPatientId_fkey" FOREIGN KEY ("registeredByPatientId") REFERENCES "patients"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "patients" ADD CONSTRAINT "patients_registeredAtEventId_fkey" FOREIGN KEY ("registeredAtEventId") REFERENCES "events"("id") ON DELETE SET NULL ON UPDATE CASCADE;
