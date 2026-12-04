-- CreateEnum
CREATE TYPE "OnlineLessonStatus" AS ENUM ('SCHEDULED', 'ENDED', 'CANCELLED');

-- CreateTable
CREATE TABLE "OnlineSlot" (
    "id" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "weekday" INTEGER NOT NULL,
    "startMinute" INTEGER NOT NULL,
    "durationMin" INTEGER NOT NULL DEFAULT 60,
    "fallbackUrl" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "OnlineSlot_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OnlineLesson" (
    "id" TEXT NOT NULL,
    "slotId" TEXT,
    "studentId" TEXT NOT NULL,
    "startsAt" TIMESTAMP(3) NOT NULL,
    "durationMin" INTEGER NOT NULL DEFAULT 60,
    "status" "OnlineLessonStatus" NOT NULL DEFAULT 'SCHEDULED',
    "joinToken" TEXT NOT NULL,
    "fallbackUrl" TEXT,
    "providerRoom" TEXT,
    "topic" TEXT,
    "recordingNow" BOOLEAN NOT NULL DEFAULT false,
    "studentSeenAt" TIMESTAMP(3),
    "teacherSeenAt" TIMESTAMP(3),
    "endedAt" TIMESTAMP(3),
    "reminderSentAt" TIMESTAMP(3),
    "summarySentAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "OnlineLesson_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RecordingSegment" (
    "id" TEXT NOT NULL,
    "lessonId" TEXT NOT NULL,
    "number" INTEGER NOT NULL,
    "topic" TEXT,
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "endedAt" TIMESTAMP(3),
    "partsTotal" INTEGER,

    CONSTRAINT "RecordingSegment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RecordingPart" (
    "id" TEXT NOT NULL,
    "segmentId" TEXT NOT NULL,
    "number" INTEGER NOT NULL,
    "durationSec" INTEGER NOT NULL,
    "sizeBytes" INTEGER NOT NULL,
    "width" INTEGER NOT NULL,
    "height" INTEGER NOT NULL,
    "telegramMessageId" INTEGER,
    "captionTotal" INTEGER,
    "sentAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RecordingPart_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "OnlineSlot_isActive_idx" ON "OnlineSlot"("isActive");

-- CreateIndex
CREATE UNIQUE INDEX "OnlineLesson_joinToken_key" ON "OnlineLesson"("joinToken");

-- CreateIndex
CREATE INDEX "OnlineLesson_startsAt_idx" ON "OnlineLesson"("startsAt");

-- CreateIndex
CREATE INDEX "OnlineLesson_studentId_idx" ON "OnlineLesson"("studentId");

-- CreateIndex
CREATE UNIQUE INDEX "OnlineLesson_slotId_startsAt_key" ON "OnlineLesson"("slotId", "startsAt");

-- CreateIndex
CREATE UNIQUE INDEX "RecordingSegment_lessonId_number_key" ON "RecordingSegment"("lessonId", "number");

-- CreateIndex
CREATE UNIQUE INDEX "RecordingPart_segmentId_number_key" ON "RecordingPart"("segmentId", "number");

-- AddForeignKey
ALTER TABLE "OnlineSlot" ADD CONSTRAINT "OnlineSlot_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OnlineLesson" ADD CONSTRAINT "OnlineLesson_slotId_fkey" FOREIGN KEY ("slotId") REFERENCES "OnlineSlot"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OnlineLesson" ADD CONSTRAINT "OnlineLesson_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RecordingSegment" ADD CONSTRAINT "RecordingSegment_lessonId_fkey" FOREIGN KEY ("lessonId") REFERENCES "OnlineLesson"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RecordingPart" ADD CONSTRAINT "RecordingPart_segmentId_fkey" FOREIGN KEY ("segmentId") REFERENCES "RecordingSegment"("id") ON DELETE CASCADE ON UPDATE CASCADE;
