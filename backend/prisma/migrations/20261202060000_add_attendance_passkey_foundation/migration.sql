-- Additive, no legacy attendance or login data updates.
BEGIN;
SET LOCAL lock_timeout = '3s';
SET LOCAL statement_timeout = '120s';

CREATE UNIQUE INDEX "User_companyId_id_employeeId_key" ON "User"("companyId", "id", "employeeId");
CREATE UNIQUE INDEX "Employee_companyId_id_key" ON "Employee"("companyId", "id");

CREATE TABLE "AttendancePasskey" (
  "id" TEXT NOT NULL,
  "companyId" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "employeeId" TEXT NOT NULL,
  "credentialId" TEXT NOT NULL,
  "publicKey" BYTEA NOT NULL,
  "signCount" BIGINT NOT NULL DEFAULT 0,
  "rpId" TEXT NOT NULL,
  "deviceType" TEXT NOT NULL,
  "backedUp" BOOLEAN NOT NULL DEFAULT false,
  "transports" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "lastUsedAt" TIMESTAMP(3),
  "revokedAt" TIMESTAMP(3),
  CONSTRAINT "AttendancePasskey_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "AttendancePasskey_credential_check" CHECK (
    length("credentialId") BETWEEN 1 AND 2048 AND "credentialId" ~ '^[A-Za-z0-9_-]+$'
    AND octet_length("publicKey") BETWEEN 1 AND 16384
    AND "signCount" BETWEEN 0 AND 4294967295
    AND length("rpId") BETWEEN 1 AND 253
    AND "deviceType" IN ('singleDevice', 'multiDevice')
    AND (NOT "backedUp" OR "deviceType" = 'multiDevice')
    AND ("lastUsedAt" IS NULL OR "lastUsedAt" >= "createdAt")
    AND ("revokedAt" IS NULL OR "revokedAt" >= "createdAt")
  ),
  CONSTRAINT "AttendancePasskey_companyId_userId_employeeId_fkey" FOREIGN KEY ("companyId", "userId", "employeeId") REFERENCES "User"("companyId", "id", "employeeId") ON DELETE CASCADE ON UPDATE RESTRICT,
  CONSTRAINT "AttendancePasskey_companyId_employeeId_fkey" FOREIGN KEY ("companyId", "employeeId") REFERENCES "Employee"("companyId", "id") ON DELETE CASCADE ON UPDATE RESTRICT
);
CREATE UNIQUE INDEX "AttendancePasskey_credentialId_key" ON "AttendancePasskey"("credentialId");
CREATE INDEX "AttendancePasskey_owner_revoked_idx" ON "AttendancePasskey"("companyId", "userId", "employeeId", "revokedAt");
CREATE INDEX "AttendancePasskey_companyId_employeeId_idx" ON "AttendancePasskey"("companyId", "employeeId");

CREATE TABLE "AttendancePasskeyChallenge" (
  "id" TEXT NOT NULL,
  "companyId" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "employeeId" TEXT NOT NULL,
  "authVersion" INTEGER NOT NULL,
  "purpose" TEXT NOT NULL,
  "challengeDigest" TEXT NOT NULL,
  "rpId" TEXT NOT NULL,
  "origin" TEXT NOT NULL,
  "workDate" DATE,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "expiresAt" TIMESTAMP(3) NOT NULL,
  "consumedAt" TIMESTAMP(3),
  CONSTRAINT "AttendancePasskeyChallenge_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "AttendancePasskeyChallenge_scope_check" CHECK (
    "authVersion" >= 0 AND "challengeDigest" ~ '^[0-9a-f]{64}$'
    AND length("rpId") BETWEEN 1 AND 253 AND length("origin") BETWEEN 1 AND 512
    AND (("purpose" = 'REGISTER' AND "workDate" IS NULL) OR
         ("purpose" IN ('CHECK_IN', 'CHECK_OUT') AND "workDate" IS NOT NULL))
    AND "expiresAt" > "createdAt" AND "expiresAt" <= "createdAt" + INTERVAL '5 minutes'
    AND ("consumedAt" IS NULL OR ("consumedAt" >= "createdAt" AND "consumedAt" < "expiresAt"))
  ),
  CONSTRAINT "AttendancePasskeyChallenge_companyId_userId_employeeId_fkey" FOREIGN KEY ("companyId", "userId", "employeeId") REFERENCES "User"("companyId", "id", "employeeId") ON DELETE CASCADE ON UPDATE RESTRICT,
  CONSTRAINT "AttendancePasskeyChallenge_companyId_employeeId_fkey" FOREIGN KEY ("companyId", "employeeId") REFERENCES "Employee"("companyId", "id") ON DELETE CASCADE ON UPDATE RESTRICT
);
CREATE UNIQUE INDEX "AttendancePasskeyChallenge_challengeDigest_key" ON "AttendancePasskeyChallenge"("challengeDigest");
CREATE INDEX "AttendancePasskeyChallenge_owner_purpose_idx" ON "AttendancePasskeyChallenge"("companyId", "userId", "employeeId", "purpose");
CREATE INDEX "AttendancePasskeyChallenge_companyId_employeeId_idx" ON "AttendancePasskeyChallenge"("companyId", "employeeId");
CREATE INDEX "AttendancePasskeyChallenge_expiresAt_idx" ON "AttendancePasskeyChallenge"("expiresAt");

-- Never expose credential/challenge tables to Supabase browser-facing roles.
ALTER TABLE "AttendancePasskey" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "AttendancePasskeyChallenge" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "AttendancePasskey", "AttendancePasskeyChallenge" FROM PUBLIC;
DO $$
DECLARE r TEXT;
BEGIN
  FOREACH r IN ARRAY ARRAY['anon','authenticated','service_role'] LOOP
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = r) THEN
      EXECUTE format('REVOKE ALL ON TABLE "AttendancePasskey", "AttendancePasskeyChallenge" FROM %I', r);
    END IF;
  END LOOP;
END $$;
COMMIT;
