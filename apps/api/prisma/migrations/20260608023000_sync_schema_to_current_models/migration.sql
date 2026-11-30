-- Bring databases created from the early migrations up to the current Prisma models.
-- This migration is intentionally guarded because some local databases already have
-- parts of this schema from prior db-push/manual changes.

ALTER TYPE "UserRole" ADD VALUE IF NOT EXISTS 'CUSTOMER';
ALTER TYPE "UserRole" ADD VALUE IF NOT EXISTS 'OPERATOR';

ALTER TYPE "BookingStatus" ADD VALUE IF NOT EXISTS 'ARRIVED';
ALTER TYPE "BookingStatus" ADD VALUE IF NOT EXISTS 'IN_PROGRESS';

DO $$ BEGIN
  CREATE TYPE "ServiceType" AS ENUM ('EMERGENCY', 'SCHEDULED', 'ON_LOCATION');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE "ConnectorType" AS ENUM ('TYPE_1', 'TYPE_2', 'CCS', 'CHADEMO', 'TESLA');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE "PaymentStatus" AS ENUM ('PENDING', 'PROCESSING', 'COMPLETED', 'FAILED', 'REFUNDED');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

ALTER TABLE "User"
  ADD COLUMN IF NOT EXISTS "phone" TEXT,
  ADD COLUMN IF NOT EXISTS "name" TEXT,
  ADD COLUMN IF NOT EXISTS "avatar" TEXT,
  ADD COLUMN IF NOT EXISTS "isVerified" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "isActive" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS "pushToken" TEXT,
  ADD COLUMN IF NOT EXISTS "stripeCustomerId" TEXT;

ALTER TABLE "User" ALTER COLUMN "email" DROP NOT NULL;
ALTER TABLE "User" ALTER COLUMN "passwordHash" DROP NOT NULL;
ALTER TABLE "User" ALTER COLUMN "firstName" DROP NOT NULL;
ALTER TABLE "User" ALTER COLUMN "lastName" DROP NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS "User_phone_key" ON "User"("phone");
CREATE UNIQUE INDEX IF NOT EXISTS "User_stripeCustomerId_key" ON "User"("stripeCustomerId");
CREATE INDEX IF NOT EXISTS "User_role_idx" ON "User"("role");
CREATE INDEX IF NOT EXISTS "User_phone_idx" ON "User"("phone");

CREATE TABLE IF NOT EXISTS "Operator" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "isAvailable" BOOLEAN NOT NULL DEFAULT false,
  "isVerified" BOOLEAN NOT NULL DEFAULT false,
  "currentLat" DOUBLE PRECISION,
  "currentLng" DOUBLE PRECISION,
  "currentHeading" DOUBLE PRECISION,
  "lastLocationAt" TIMESTAMP(3),
  "truckModel" TEXT,
  "truckPlate" TEXT,
  "supportedConnectors" "ConnectorType"[] NOT NULL DEFAULT ARRAY[]::"ConnectorType"[],
  "maxKwhCapacity" DOUBLE PRECISION NOT NULL DEFAULT 50,
  "stripeAccountId" TEXT,
  "rating" DOUBLE PRECISION NOT NULL DEFAULT 0,
  "totalRatings" INTEGER NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Operator_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "Operator_userId_key" ON "Operator"("userId");
CREATE UNIQUE INDEX IF NOT EXISTS "Operator_stripeAccountId_key" ON "Operator"("stripeAccountId");
CREATE INDEX IF NOT EXISTS "Operator_isAvailable_isVerified_idx" ON "Operator"("isAvailable", "isVerified");
CREATE INDEX IF NOT EXISTS "Operator_currentLat_currentLng_idx" ON "Operator"("currentLat", "currentLng");

DO $$ BEGIN
  ALTER TABLE "Operator" ADD CONSTRAINT "Operator_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

ALTER TABLE "DriverProfile"
  ADD COLUMN IF NOT EXISTS "latitude" DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS "longitude" DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS "lastLocationUpdate" TIMESTAMP(3);

CREATE TABLE IF NOT EXISTS "Vehicle" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "brand" TEXT,
  "model" TEXT NOT NULL,
  "year" INTEGER NOT NULL,
  "portType" TEXT,
  "batteryCapacity" DOUBLE PRECISION NOT NULL,
  "plateNumber" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Vehicle_pkey" PRIMARY KEY ("id")
);

DO $$ BEGIN
  ALTER TABLE "Vehicle" ADD CONSTRAINT "Vehicle_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

ALTER TABLE "Vehicle"
  ADD COLUMN IF NOT EXISTS "make" TEXT,
  ADD COLUMN IF NOT EXISTS "connectorType" "ConnectorType",
  ADD COLUMN IF NOT EXISTS "licensePlate" TEXT,
  ADD COLUMN IF NOT EXISTS "isDefault" BOOLEAN NOT NULL DEFAULT false;

CREATE INDEX IF NOT EXISTS "Vehicle_userId_idx" ON "Vehicle"("userId");

ALTER TABLE "Booking"
  ADD COLUMN IF NOT EXISTS "operatorId" TEXT,
  ADD COLUMN IF NOT EXISTS "serviceType" "ServiceType" NOT NULL DEFAULT 'ON_LOCATION',
  ADD COLUMN IF NOT EXISTS "pickupLat" DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS "pickupLng" DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS "pickupAddress" TEXT,
  ADD COLUMN IF NOT EXISTS "scheduledAt" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "estimatedCost" DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS "finalCost" DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS "estimatedEta" INTEGER,
  ADD COLUMN IF NOT EXISTS "notes" TEXT,
  ADD COLUMN IF NOT EXISTS "cancelReason" TEXT,
  ADD COLUMN IF NOT EXISTS "originLat" DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS "originLng" DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS "destLat" DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS "destLng" DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS "batteryTarget" INTEGER,
  ADD COLUMN IF NOT EXISTS "estimatedPrice" DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS "actualPrice" DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS "distance" DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS "duration" DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS "vehicleId" TEXT;

ALTER TABLE "Booking" ALTER COLUMN "invoiceId" DROP NOT NULL;
ALTER TABLE "Booking" ALTER COLUMN "rechargeAddress" DROP NOT NULL;
ALTER TABLE "Booking" ALTER COLUMN "reservationAt" DROP NOT NULL;
ALTER TABLE "Booking" ALTER COLUMN "carModel" DROP NOT NULL;

CREATE INDEX IF NOT EXISTS "Booking_customerId_status_idx" ON "Booking"("customerId", "status");
CREATE INDEX IF NOT EXISTS "Booking_operatorId_status_idx" ON "Booking"("operatorId", "status");
CREATE INDEX IF NOT EXISTS "Booking_vehicleId_idx" ON "Booking"("vehicleId");
CREATE INDEX IF NOT EXISTS "Booking_createdAt_idx" ON "Booking"("createdAt");
CREATE INDEX IF NOT EXISTS "Booking_scheduledAt_idx" ON "Booking"("scheduledAt");

DO $$ BEGIN
  ALTER TABLE "Booking" ADD CONSTRAINT "Booking_operatorId_fkey"
    FOREIGN KEY ("operatorId") REFERENCES "Operator"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "Booking" ADD CONSTRAINT "Booking_vehicleId_fkey"
    FOREIGN KEY ("vehicleId") REFERENCES "Vehicle"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS "Session" (
  "id" TEXT NOT NULL,
  "bookingId" TEXT NOT NULL,
  "operatorId" TEXT NOT NULL,
  "startedAt" TIMESTAMP(3),
  "endedAt" TIMESTAMP(3),
  "kwhDelivered" DOUBLE PRECISION,
  "costPerKwh" DOUBLE PRECISION NOT NULL,
  "totalCost" DOUBLE PRECISION,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Session_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "Session_bookingId_key" ON "Session"("bookingId");
CREATE INDEX IF NOT EXISTS "Session_operatorId_idx" ON "Session"("operatorId");

DO $$ BEGIN
  ALTER TABLE "Session" ADD CONSTRAINT "Session_bookingId_fkey"
    FOREIGN KEY ("bookingId") REFERENCES "Booking"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "Session" ADD CONSTRAINT "Session_operatorId_fkey"
    FOREIGN KEY ("operatorId") REFERENCES "Operator"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS "Payment" (
  "id" TEXT NOT NULL,
  "bookingId" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "stripePaymentIntentId" TEXT,
  "amount" DOUBLE PRECISION NOT NULL,
  "currency" TEXT NOT NULL DEFAULT 'usd',
  "status" "PaymentStatus" NOT NULL DEFAULT 'PENDING',
  "receiptUrl" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Payment_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "Payment_bookingId_key" ON "Payment"("bookingId");
CREATE UNIQUE INDEX IF NOT EXISTS "Payment_stripePaymentIntentId_key" ON "Payment"("stripePaymentIntentId");
CREATE INDEX IF NOT EXISTS "Payment_userId_idx" ON "Payment"("userId");
CREATE INDEX IF NOT EXISTS "Payment_status_idx" ON "Payment"("status");

DO $$ BEGIN
  ALTER TABLE "Payment" ADD CONSTRAINT "Payment_bookingId_fkey"
    FOREIGN KEY ("bookingId") REFERENCES "Booking"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "Payment" ADD CONSTRAINT "Payment_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS "Rating" (
  "id" TEXT NOT NULL,
  "bookingId" TEXT NOT NULL,
  "raterId" TEXT NOT NULL,
  "rateeId" TEXT NOT NULL,
  "score" INTEGER NOT NULL,
  "comment" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "Rating_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "Rating_bookingId_key" ON "Rating"("bookingId");
CREATE INDEX IF NOT EXISTS "Rating_raterId_idx" ON "Rating"("raterId");
CREATE INDEX IF NOT EXISTS "Rating_rateeId_idx" ON "Rating"("rateeId");

DO $$ BEGIN
  ALTER TABLE "Rating" ADD CONSTRAINT "Rating_bookingId_fkey"
    FOREIGN KEY ("bookingId") REFERENCES "Booking"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "Rating" ADD CONSTRAINT "Rating_raterId_fkey"
    FOREIGN KEY ("raterId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "Rating" ADD CONSTRAINT "Rating_rateeId_fkey"
    FOREIGN KEY ("rateeId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS "ServiceZone" (
  "id" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "polygon" JSONB NOT NULL,
  "costPerKwh" DOUBLE PRECISION NOT NULL,
  "baseFee" DOUBLE PRECISION NOT NULL,
  "emergencyMultiplier" DOUBLE PRECISION NOT NULL DEFAULT 1.5,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "ServiceZone_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "ServiceZone_isActive_idx" ON "ServiceZone"("isActive");

CREATE TABLE IF NOT EXISTS "OtpCode" (
  "id" TEXT NOT NULL,
  "phone" TEXT NOT NULL,
  "code" TEXT NOT NULL,
  "expiresAt" TIMESTAMP(3) NOT NULL,
  "used" BOOLEAN NOT NULL DEFAULT false,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "OtpCode_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "OtpCode_phone_idx" ON "OtpCode"("phone");
CREATE INDEX IF NOT EXISTS "OtpCode_phone_used_idx" ON "OtpCode"("phone", "used");
CREATE INDEX IF NOT EXISTS "OtpCode_phone_createdAt_idx" ON "OtpCode"("phone", "createdAt");

CREATE INDEX IF NOT EXISTS "Otp_email_idx" ON "Otp"("email");
