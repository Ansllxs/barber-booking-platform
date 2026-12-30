-- Additive change. Existing barbers keep their current access.
ALTER TABLE "Barber" ADD COLUMN IF NOT EXISTS "accessPinHash" TEXT;
