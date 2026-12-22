import crypto from "crypto";
import "../config/env";

export interface RazorpayCredentials {
  keyId: string;
  keySecret: string;
}

export function getRazorpayCredentials(): RazorpayCredentials {
  const keyId = process.env.RAZORPAY_KEY_ID?.trim();
  const keySecret = process.env.RAZORPAY_KEY_SECRET?.trim();
  if (!keyId || !keySecret) {
    throw new Error("Razorpay payment gateway is not configured (missing RAZORPAY_KEY_ID or RAZORPAY_KEY_SECRET).");
  }
  return { keyId, keySecret };
}

export function getRazorpayWebhookSecret(): string {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET?.trim();
  if (!secret) {
    throw new Error("Razorpay webhook secret is not configured (missing RAZORPAY_WEBHOOK_SECRET).");
  }
  return secret;
}

function getRazorpayApiBase(): string {
  if (process.env.NODE_ENV !== "production" && process.env.RAZORPAY_API_BASE?.trim()) {
    return process.env.RAZORPAY_API_BASE.trim().replace(/\/$/, "");
  }
  return "https://api.razorpay.com/v1";
}

function authHeader(creds: RazorpayCredentials): string {
  return "Basic " + Buffer.from(`${creds.keyId}:${creds.keySecret}`).toString("base64");
}

export interface RazorpayOrderResponse {
  id: string;
  entity: string;
  amount: number;
  amount_paid: number;
  amount_due: number;
  currency: string;
  receipt: string;
  status: string;
  notes?: Record<string, string>;
  created_at: number;
}

export async function createRazorpayOrder(params: {
  amountPaisa: number;
  currency?: string;
  receipt: string;
  notes?: Record<string, string>;
}): Promise<RazorpayOrderResponse> {
  const creds = getRazorpayCredentials();
  const res = await fetch(`${getRazorpayApiBase()}/orders`, {
    method: "POST",
    headers: {
      Authorization: authHeader(creds),
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      amount: params.amountPaisa,
      currency: params.currency || "INR",
      receipt: params.receipt.slice(0, 40),
      notes: params.notes || {},
    }),
  });

  const data = (await res.json().catch(() => ({}))) as RazorpayOrderResponse & {
    error?: { description?: string; reason?: string };
  };
  if (!res.ok || !data.id) {
    const desc = data?.error?.description || data?.error?.reason || `Razorpay order creation failed (${res.status})`;
    throw new Error(desc);
  }
  return data;
}

export function verifyRazorpayCheckoutSignature(params: {
  orderId: string;
  paymentId: string;
  signature: string;
}): boolean {
  const { keySecret } = getRazorpayCredentials();
  if (!params.orderId || !params.paymentId || !params.signature) return false;
  const expected = crypto
    .createHmac("sha256", keySecret)
    .update(`${params.orderId}|${params.paymentId}`)
    .digest("hex");

  const expectedBuf = Buffer.from(expected, "utf8");
  const actualBuf = Buffer.from(params.signature.trim(), "utf8");
  if (expectedBuf.length !== actualBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, actualBuf);
}

export function verifyRazorpayWebhookSignature(params: {
  rawBody: Buffer | string;
  signature: string;
}): boolean {
  const secret = getRazorpayWebhookSecret();
  if (!params.signature) return false;
  const expected = crypto
    .createHmac("sha256", secret)
    .update(params.rawBody)
    .digest("hex");

  const expectedBuf = Buffer.from(expected, "utf8");
  const actualBuf = Buffer.from(params.signature.trim(), "utf8");
  if (expectedBuf.length !== actualBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, actualBuf);
}

export interface RazorpayRefundResponse {
  id: string;
  entity: string;
  amount: number;
  currency: string;
  payment_id: string;
  status: string;
  created_at: number;
}

export async function createRazorpayRefund(params: {
  paymentId: string;
  amountPaisa: number;
  notes?: Record<string, string>;
}): Promise<RazorpayRefundResponse> {
  const creds = getRazorpayCredentials();
  const res = await fetch(`${getRazorpayApiBase()}/payments/${encodeURIComponent(params.paymentId)}/refund`, {
    method: "POST",
    headers: {
      Authorization: authHeader(creds),
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      amount: params.amountPaisa,
      speed: "normal",
      notes: params.notes || {},
    }),
  });

  const data = (await res.json().catch(() => ({}))) as RazorpayRefundResponse & {
    error?: { description?: string; reason?: string };
  };
  if (!res.ok || !data.id) {
    const desc = data?.error?.description || data?.error?.reason || `Razorpay refund failed (${res.status})`;
    throw new Error(desc);
  }
  return data;
}
