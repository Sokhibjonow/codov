-- AlterTable
ALTER TABLE "Notification" ADD COLUMN "key" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "Notification_userId_key_key" ON "Notification"("userId", "key");
