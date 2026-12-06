-- Works the teacher shows on the public site (home and direction page), only while the portfolio is open with consent
ALTER TABLE "Portfolio" ADD COLUMN "landing" TEXT[] DEFAULT ARRAY[]::TEXT[];
