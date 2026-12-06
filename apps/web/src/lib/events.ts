import { prisma } from "./prisma";
import crypto from "crypto";
import { NotificationChannel, NotificationSimulatedStatus, Prisma } from "@prisma/client";

/**
 * Normalizes a phone number to standard E.164 format.
 * Defaults to Indian country code +91 if not prefixed.
 */
export function normalizePhoneE164(phone: string): string {
  const cleaned = phone.replace(/[^\d+]/g, "").trim();
  if (!cleaned) return "";

  if (cleaned.startsWith("+")) {
    return cleaned;
  }
  if (cleaned.startsWith("91") && cleaned.length === 12) {
    return `+${cleaned}`;
  }
  if (cleaned.length === 10) {
    return `+91${cleaned}`;
  }
  return `+${cleaned}`;
}

/**
 * Generates an event-slug from a title, making it URL-friendly.
 */
export function generateEventSlug(title: string): string {
  const base = title
    .toLowerCase()
    .replace(/[^\w\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-");
  const randomSuffix = crypto.randomBytes(3).toString("hex");
  return `${base}-${randomSuffix}`;
}

/**
 * Generates a unique, human-readable registration number:
 * Format: EVT-YYYYMMDD-XXXX
 */
export function generateRegistrationNumber(): string {
  const now = new Date();
  const dateStr = now.toISOString().slice(0, 10).replace(/-/g, "");
  const rand = crypto.randomBytes(2).toString("hex").toUpperCase();
  return `EVT-${dateStr}-${rand}`;
}

interface SimulatedNotificationParams {
  eventId?: string | null;
  registrationId?: string | null;
  channel: NotificationChannel;
  recipient: string;
  templateId: string;
  payload: Record<string, unknown>;
}

/**
 * Records a simulated notification dispatch in the event_notification_logs table.
 * Strictly guarantees that ZERO paid SMS, WhatsApp or email services are invoked.
 */
export async function dispatchSimulatedNotification(params: SimulatedNotificationParams) {
  try {
    return await prisma.eventNotificationLog.create({
      data: {
        eventId: params.eventId || null,
        registrationId: params.registrationId || null,
        channel: params.channel,
        recipient: params.recipient,
        templateId: params.templateId,
        payload: params.payload as Prisma.InputJsonValue,
        status: NotificationSimulatedStatus.SIMULATED_DISPATCHED_ONLY,
        simulationNotice: "SIMULATION ONLY - No external SMS, WhatsApp or email gateway invoked.",
      },
    });
  } catch (err) {
    console.error("[NOTIFICATION-SIMULATION-ERROR] Failed to record simulated notification:", err);
    return null;
  }
}
