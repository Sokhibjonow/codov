-- Limits kept in the database (trial lesson requests): one row per counted attempt, keyed by a hash
CREATE TABLE "RateLimitHit" (
    "id" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RateLimitHit_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "RateLimitHit_key_createdAt_idx" ON "RateLimitHit"("key", "createdAt");

CREATE INDEX "RateLimitHit_createdAt_idx" ON "RateLimitHit"("createdAt");
