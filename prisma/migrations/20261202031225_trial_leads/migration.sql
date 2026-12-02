-- CreateEnum
CREATE TYPE "LeadFor" AS ENUM ('CHILD', 'SELF');

-- CreateEnum
CREATE TYPE "LeadDirection" AS ENUM ('KIDS', 'CODE', 'AI', 'OFFICE', 'UNKNOWN');

-- CreateEnum
CREATE TYPE "LeadFormat" AS ENUM ('GROUP', 'INDIVIDUAL');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "LeadStatus" ADD VALUE 'BOOKED';
ALTER TYPE "LeadStatus" ADD VALUE 'CAME';
ALTER TYPE "LeadStatus" ADD VALUE 'PAID';
ALTER TYPE "LeadStatus" ADD VALUE 'REJECTED';

-- AlterTable
ALTER TABLE "Lead" ADD COLUMN     "childAge" INTEGER,
ADD COLUMN     "direction" "LeadDirection",
ADD COLUMN     "forWhom" "LeadFor",
ADD COLUMN     "format" "LeadFormat",
ADD COLUMN     "isRepeat" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "locale" "Locale",
ADD COLUMN     "preferredTime" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "referrer" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "reminded2hAt" TIMESTAMP(3),
ADD COLUMN     "reminded30mAt" TIMESTAMP(3),
ADD COLUMN     "source" TEXT NOT NULL DEFAULT 'register',
ADD COLUMN     "studentId" TEXT,
ADD COLUMN     "trialAt" TIMESTAMP(3),
ADD COLUMN     "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN     "utmCampaign" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "utmContent" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "utmMedium" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "utmSource" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "utmTerm" TEXT NOT NULL DEFAULT '';

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "mustChangePassword" BOOLEAN NOT NULL DEFAULT false;

-- CreateIndex
CREATE INDEX "Lead_phone_createdAt_idx" ON "Lead"("phone", "createdAt");

-- CreateIndex
CREATE INDEX "Lead_updatedAt_idx" ON "Lead"("updatedAt");

-- AddForeignKey
ALTER TABLE "Lead" ADD CONSTRAINT "Lead_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
