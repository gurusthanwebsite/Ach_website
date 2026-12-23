-- Add optional whatsapp_phone_e164 column on supporters
ALTER TABLE "supporters" ADD COLUMN "whatsapp_phone_e164" VARCHAR(20);
