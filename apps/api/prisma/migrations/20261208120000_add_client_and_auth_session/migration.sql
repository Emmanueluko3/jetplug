-- Post-schema update: introduce dependent Client records and AuthSession tracking
-- CreateTable
CREATE TABLE IF NOT EXISTS "Client" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "clientKey" TEXT NOT NULL DEFAULT 'web',
    "clientEmail" TEXT,
    "name" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "lastLoginAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Client_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "AuthSession" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "clientId" TEXT NOT NULL,
    "sessionToken" TEXT NOT NULL,
    "refreshTokenHash" TEXT NOT NULL,
    "userAgent" TEXT,
    "ipAddress" TEXT,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "revokedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AuthSession_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX IF NOT EXISTS "Client_userId_idx" ON "Client"("userId");

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "Client_userId_clientKey_key" ON "Client"("userId", "clientKey");

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "Client_clientEmail_clientKey_key" ON "Client"("clientEmail", "clientKey");

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "AuthSession_sessionToken_key" ON "AuthSession"("sessionToken");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "AuthSession_userId_revokedAt_idx" ON "AuthSession"("userId", "revokedAt");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "AuthSession_clientId_idx" ON "AuthSession"("clientId");

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "AuthSession_userId_clientId_key" ON "AuthSession"("userId", "clientId");

-- AddForeignKey
DO $$ BEGIN
  ALTER TABLE "Client" ADD CONSTRAINT "Client_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- AddForeignKey
DO $$ BEGIN
  ALTER TABLE "AuthSession" ADD CONSTRAINT "AuthSession_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- AddForeignKey
DO $$ BEGIN
  ALTER TABLE "AuthSession" ADD CONSTRAINT "AuthSession_clientId_fkey"
    FOREIGN KEY ("clientId") REFERENCES "Client"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- Backfill legacy users with default web Client records (without clientEmail populated)
INSERT INTO "Client" ("id", "userId", "clientKey", "name", "isActive", "createdAt", "updatedAt")
SELECT
    'cli_' || md5("id" || ':web'),
    "id",
    'web',
    'Legacy Web Client',
    true,
    CURRENT_TIMESTAMP,
    CURRENT_TIMESTAMP
FROM "User"
ON CONFLICT ("userId", "clientKey") DO NOTHING;
