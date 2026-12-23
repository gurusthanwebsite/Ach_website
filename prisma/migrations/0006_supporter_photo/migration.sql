-- Add optional photo_url column on supporters (required at registration in application layer)
ALTER TABLE "supporters" ADD COLUMN "photo_url" TEXT;
