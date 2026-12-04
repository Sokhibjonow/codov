-- Online lessons in the student's cabinet: the secret link only for students without an account,
-- and the page the student has open (the teacher sees their current task)
ALTER TABLE "OnlineSlot" ADD COLUMN "guestLink" BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE "OnlineLesson" ADD COLUMN "guestLink" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN "studentPath" TEXT;
