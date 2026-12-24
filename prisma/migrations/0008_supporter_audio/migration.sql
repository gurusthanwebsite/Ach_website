-- Add optional audio_url column on supporters for voice introduction
ALTER TABLE "supporters" ADD COLUMN "audio_url" TEXT;
