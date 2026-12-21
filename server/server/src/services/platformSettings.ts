import { prisma } from "../lib/prisma.js";

export type PlatformSettings = {
  publicRegistrationEnabled: boolean;
  requireVerifiedFirebaseEmail: boolean;
  sessionDurationDays: number;
  emailEnabled: boolean;
  googleEnabled: boolean;
  whatsappEnabled: boolean;
  razorpayEnabled: boolean;
  aiEnabled: boolean;
};

const defaults: PlatformSettings = {
  publicRegistrationEnabled: true,
  requireVerifiedFirebaseEmail: false,
  sessionDurationDays: Number(process.env.SESSION_DURATION_DAYS || 7),
  emailEnabled: true,
  googleEnabled: true,
  whatsappEnabled: true,
  razorpayEnabled: true,
  aiEnabled: true,
};

const booleanKeys = [
  "publicRegistrationEnabled",
  "requireVerifiedFirebaseEmail",
  "emailEnabled",
  "googleEnabled",
  "whatsappEnabled",
  "razorpayEnabled",
  "aiEnabled",
] as const;

export async function getPlatformSettings(): Promise<PlatformSettings> {
  const rows = await prisma.platformSetting.findMany();
  const settings = { ...defaults };

  for (const row of rows) {
    if ((booleanKeys as readonly string[]).includes(row.key)) {
      if (row.value !== "true" && row.value !== "false") {
        throw new Error(`Invalid stored platform setting: ${row.key}`);
      }
      const value = row.value === "true";
      switch (row.key) {
        case "publicRegistrationEnabled": settings.publicRegistrationEnabled = value; break;
        case "requireVerifiedFirebaseEmail": settings.requireVerifiedFirebaseEmail = value; break;
        case "emailEnabled": settings.emailEnabled = value; break;
        case "googleEnabled": settings.googleEnabled = value; break;
        case "whatsappEnabled": settings.whatsappEnabled = value; break;
        case "razorpayEnabled": settings.razorpayEnabled = value; break;
        case "aiEnabled": settings.aiEnabled = value; break;
      }
    } else if (row.key === "sessionDurationDays") {
      const value = Number(row.value);
      if (!Number.isInteger(value) || value < 1 || value > 30) {
        throw new Error("Stored session duration must be an integer between 1 and 30 days");
      }
      settings.sessionDurationDays = value;
    }
  }

  return settings;
}

export async function savePlatformSettings(
  settings: PlatformSettings,
  updatedBy: string,
): Promise<void> {
  await prisma.$transaction(
    Object.entries(settings).map(([key, value]) =>
      prisma.platformSetting.upsert({
        where: { key },
        create: { key, value: String(value), updatedBy },
        update: { value: String(value), updatedBy },
      }),
    ),
  );
}

export async function getIntegrationStatus(settings: PlatformSettings) {
  return {
    email: {
      enabled: settings.emailEnabled,
      configured: Boolean(process.env.RESEND_API_KEY && process.env.NOTIFICATION_FROM_EMAIL),
    },
    google: {
      enabled: settings.googleEnabled,
      configured: Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET && process.env.GOOGLE_REFRESH_TOKEN),
    },
    whatsapp: {
      enabled: settings.whatsappEnabled,
      configured: Boolean(process.env.WHATSAPP_ACCESS_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID),
    },
    razorpay: {
      enabled: settings.razorpayEnabled,
      configured: Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET && process.env.RAZORPAY_WEBHOOK_SECRET),
    },
    ai: {
      enabled: settings.aiEnabled,
      configured: Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_PAID_TIER_CONFIRMED === "true"),
    },
  };
}
