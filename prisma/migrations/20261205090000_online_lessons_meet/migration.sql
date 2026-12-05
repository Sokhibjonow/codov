-- Online lessons happen in Google Meet: the slot's spare link becomes its one permanent Meet link
ALTER TABLE "OnlineSlot" RENAME COLUMN "fallbackUrl" TO "meetUrl";

ALTER TABLE "OnlineLesson" RENAME COLUMN "fallbackUrl" TO "meetUrl";
