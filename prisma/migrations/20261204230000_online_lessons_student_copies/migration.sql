-- Recordings of an online lesson are copied to the student and their parents after "Запись полная"
ALTER TABLE "OnlineLesson" ADD COLUMN "sendToStudent" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN "studentSentAt" TIMESTAMP(3);
