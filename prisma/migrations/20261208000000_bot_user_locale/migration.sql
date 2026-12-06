-- The language a gift bot user picked after Start ("uz" or "ru"); null until they pick
ALTER TABLE "BotUser" ADD COLUMN "locale" TEXT;
