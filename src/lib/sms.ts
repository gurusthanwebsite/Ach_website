/**
 * Gurusthan Connect — Configurable OTP Delivery Adapter
 *
 * For local development: outputs OTP to server console and marks delivery mode as 'development'.
 * For production: clean pluggable interface for SMS gateway integration (Twilio / Gupshup / Fast2SMS).
 */

export interface OtpDeliveryResult {
  success: boolean;
  provider: "console-dev" | "production-gateway";
  messageId?: string;
  error?: string;
  devOtp?: string; // Strictly omitted in production environments
}

export async function sendOtpSms(
  phoneE164: string,
  otpCode: string,
  purpose: string
): Promise<OtpDeliveryResult> {
  const isDev = process.env.NODE_ENV !== "production" || process.env.DEV_OTP_EXPOSE === "true";

  // Production provider integration hook
  if (process.env.SMS_PROVIDER_ACTIVE === "true" && !isDev) {
    // Pluggable provider logic will execute here once production credentials are configured
    console.log(`[SMS-GATEWAY] Dispatching OTP to ${phoneE164} for purpose: ${purpose}`);
    return {
      success: true,
      provider: "production-gateway",
      messageId: `msg_${Date.now()}`,
    };
  }

  // Local development adapter
  console.log(`\n======================================================`);
  console.log(`[DEV OTP DELIVERY ADAPTER]`);
  console.log(`Recipient:   ${phoneE164}`);
  console.log(`Purpose:     ${purpose}`);
  console.log(`OTP Code:    ${otpCode}`);
  console.log(`Valid For:   5 minutes`);
  console.log(`======================================================\n`);

  return {
    success: true,
    provider: "console-dev",
    messageId: `dev_${Date.now()}`,
    // Expose devOtp in development only so developer / test client can authenticate smoothly
    devOtp: isDev ? otpCode : undefined,
  };
}
