import fs from "fs";
import path from "path";

function loadEnvFile(filename: string) {
  const candidates = [
    path.resolve(process.cwd(), filename),
    path.resolve(process.cwd(), "..", "..", filename),
  ];
  for (const filePath of candidates) {
    if (!fs.existsSync(filePath)) continue;
    const lines = fs.readFileSync(filePath, "utf8").split(/\r?\n/);
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;
      const eqIndex = trimmed.indexOf("=");
      if (eqIndex <= 0) continue;
      const key = trimmed.slice(0, eqIndex).trim();
      let val = trimmed.slice(eqIndex + 1).trim();
      if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
        val = val.slice(1, -1);
      }
      if (process.env[key] === undefined) {
        process.env[key] = val;
      }
    }
    break;
  }
}

loadEnvFile(".env");
loadEnvFile(".env.local");

const isProd = process.env.NODE_ENV === "production";
const allowHttpCookie = !isProd && process.env.ALLOW_HTTP_COOKIE === "true";
const isStrictProd = isProd;

if (isProd) {
  if (!process.env.DATABASE_URL?.trim()) {
    throw new Error("[FATAL] DATABASE_URL environment variable is required in production.");
  }
  if (!process.env.OTP_PEPPER_V1?.trim()) {
    throw new Error("[FATAL] OTP_PEPPER_V1 environment variable is required in production.");
  }
  if (!process.env.SESSION_SECRET?.trim()) {
    throw new Error("[FATAL] SESSION_SECRET environment variable is required in production.");
  }
  if (!process.env.FINANCIAL_ENCRYPTION_KEY?.trim()) {
    throw new Error("[FATAL] FINANCIAL_ENCRYPTION_KEY environment variable is required in production.");
  }
}

export const env = {
  nodeEnv: process.env.NODE_ENV || "development",
  isProd,
  isStrictProd,
  port: parseInt(process.env.PORT || "4000", 10),
  host: process.env.HOST || "0.0.0.0",
  corsOrigins: (process.env.CORS_ORIGIN || "http://localhost:3000,http://127.0.0.1:3000")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean),
  allowHttpCookie,
  cookieDomain: process.env.COOKIE_DOMAIN || undefined,
  logLevel: process.env.LOG_LEVEL || "info",
};
