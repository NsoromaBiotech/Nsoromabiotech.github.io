export const REGION = "europe-west1";

export function configuration(overrides = {}) {
  const emulator = !!process.env.FIRESTORE_EMULATOR_HOST;
  const siteUrl = (process.env.PUBLIC_SITE_URL || "https://nsoromabiotech.github.io").replace(/\/$/, "");
  return {
    emulator, siteUrl,
    origins: (process.env.ALLOWED_ORIGINS || "https://nsoromabiotech.github.io,https://nsoroma.bio,https://www.nsoroma.bio").split(",").map(value => value.trim()).filter(Boolean),
    notifyEmail: process.env.NOTIFY_EMAIL || "justiceoheneamofa@gmail.com",
    fromEmail: process.env.FROM_EMAIL || "justiceoheneamofa@gmail.com",
    smtpHost: process.env.SMTP_HOST || "smtp.gmail.com",
    smtpPort: Number(process.env.SMTP_PORT || 465),
    smtpUser: process.env.SMTP_USER || "justiceoheneamofa@gmail.com",
    // Production secrets are bound to the Functions that use them.
    tokenSecret: process.env.TOKEN_SECRET || (emulator ? "local-emulator-only-secret" : ""),
    smtpPassword: process.env.SMTP_PASSWORD || "",
    ipLimit: 20, emailLimit: 5, maxAttempts: 6,
    ...overrides,
  };
}
