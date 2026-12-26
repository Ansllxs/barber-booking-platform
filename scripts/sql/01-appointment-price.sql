-- Apply once to a backed-up existing database before deploying this branch.
-- Legacy appointments have no stored price; mark catalog-based estimates.
BEGIN;
ALTER TABLE "Appointment" ADD COLUMN "priceCrc" INTEGER;
ALTER TABLE "Appointment" ADD COLUMN "priceEstimated" BOOLEAN NOT NULL DEFAULT false;
UPDATE "Appointment" AS a
SET "priceCrc" = s."priceCrc", "priceEstimated" = true
FROM "Service" AS s
WHERE a."serviceId" = s.id;
ALTER TABLE "Appointment" ALTER COLUMN "priceCrc" SET NOT NULL;
COMMIT;
