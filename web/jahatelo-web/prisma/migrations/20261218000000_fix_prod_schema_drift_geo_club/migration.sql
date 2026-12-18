-- 20261218000000_fix_prod_schema_drift_geo_club
-- Corrige el drift entre la DB de producción y el schema de origin/main:
--  * VisitorEvent: columnas GeoIP (MaxMind, PRs #161/#168/#170) — causa del HTTP 500 en
--    /api/admin/analytics/visitors (la consulta selecciona columnas inexistentes en prod).
--  * Jahatelo Club (PR #158): UserSubscription + MotelDiscountAgreement + sus enums.
--  * PromoCode.userId: vínculo código-usuario del Club.
-- SQL idempotente a propósito: parte de estos efectos fueron aplicados a mano en producción
-- sin registro en _prisma_migrations; re-ejecutar no debe romper nada.

-- ================= Enums (Club) =================
DO $$ BEGIN
  CREATE TYPE "SubscriptionStatus" AS ENUM ('ACTIVE', 'CANCELLED', 'EXPIRED', 'PAST_DUE');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE "DiscountType" AS ENUM ('PERCENTAGE_TOTAL', 'PERCENTAGE_ROOM', 'FIXED_AMOUNT', 'FREE_PRODUCT', 'COMBINED');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- ================= VisitorEvent: columnas GeoIP =================
ALTER TABLE "VisitorEvent"
  ADD COLUMN IF NOT EXISTS "countryCode" TEXT,
  ADD COLUMN IF NOT EXISTS "countryName" TEXT,
  ADD COLUMN IF NOT EXISTS "region" TEXT,
  ADD COLUMN IF NOT EXISTS "city" TEXT,
  ADD COLUMN IF NOT EXISTS "isp" TEXT;

CREATE INDEX IF NOT EXISTS "VisitorEvent_countryCode_idx" ON "VisitorEvent"("countryCode");
CREATE INDEX IF NOT EXISTS "VisitorEvent_city_idx" ON "VisitorEvent"("city");

-- ================= PromoCode.userId (Club) =================
ALTER TABLE "PromoCode" ADD COLUMN IF NOT EXISTS "userId" TEXT;
CREATE INDEX IF NOT EXISTS "PromoCode_promoId_userId_idx" ON "PromoCode"("promoId", "userId");

-- ================= UserSubscription (Club B2C) =================
CREATE TABLE IF NOT EXISTS "UserSubscription" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "status" "SubscriptionStatus" NOT NULL DEFAULT 'ACTIVE',
  "tier" TEXT NOT NULL DEFAULT 'CLUB',
  "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "expiresAt" TIMESTAMP(3),
  "cancelledAt" TIMESTAMP(3),
  "paymentProvider" TEXT,
  "externalId" TEXT,
  "lastPaymentAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "UserSubscription_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "UserSubscription_userId_key" ON "UserSubscription"("userId");
CREATE INDEX IF NOT EXISTS "UserSubscription_userId_status_idx" ON "UserSubscription"("userId", "status");
CREATE INDEX IF NOT EXISTS "UserSubscription_status_expiresAt_idx" ON "UserSubscription"("status", "expiresAt");
CREATE INDEX IF NOT EXISTS "UserSubscription_externalId_idx" ON "UserSubscription"("externalId");

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'UserSubscription_userId_fkey') THEN
    ALTER TABLE "UserSubscription" ADD CONSTRAINT "UserSubscription_userId_fkey"
      FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

-- ================= MotelDiscountAgreement (Club B2B) =================
CREATE TABLE IF NOT EXISTS "MotelDiscountAgreement" (
  "id" TEXT NOT NULL,
  "motelId" TEXT NOT NULL,
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "discountType" "DiscountType" NOT NULL DEFAULT 'PERCENTAGE_TOTAL',
  "discountValue" DOUBLE PRECISION NOT NULL,
  "benefitSummary" TEXT NOT NULL,
  "extraBenefit" TEXT,
  "validFrom" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "validUntil" TIMESTAMP(3),
  "agreedPlanPrice" INTEGER,
  "originalPlanPrice" INTEGER,
  "notes" TEXT,
  "createdBy" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "MotelDiscountAgreement_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "MotelDiscountAgreement_motelId_key" ON "MotelDiscountAgreement"("motelId");
CREATE INDEX IF NOT EXISTS "MotelDiscountAgreement_motelId_isActive_idx" ON "MotelDiscountAgreement"("motelId", "isActive");
CREATE INDEX IF NOT EXISTS "MotelDiscountAgreement_isActive_validFrom_validUntil_idx" ON "MotelDiscountAgreement"("isActive", "validFrom", "validUntil");

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'MotelDiscountAgreement_motelId_fkey') THEN
    ALTER TABLE "MotelDiscountAgreement" ADD CONSTRAINT "MotelDiscountAgreement_motelId_fkey"
      FOREIGN KEY ("motelId") REFERENCES "Motel"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;
