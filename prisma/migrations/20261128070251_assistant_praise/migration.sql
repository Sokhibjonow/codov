-- AlterEnum
ALTER TYPE "AssistantKind" ADD VALUE 'PRAISE';

-- AlterTable
ALTER TABLE "AssistantMessage" ADD COLUMN     "signal" TEXT NOT NULL DEFAULT '';
