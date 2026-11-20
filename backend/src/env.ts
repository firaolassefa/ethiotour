/**
 * Environment variable validation.
 *
 * This module is imported at the very top of server.ts. It uses Zod to parse
 * and validate all required environment variables on startup, failing fast with
 * a descriptive error message if anything is missing or malformed.
 *
 * Import this module once (in server.ts) before importing any other module that
 * reads from process.env.
 */
import { z } from "zod";

const envSchema = z.object({
  // Database
  DATABASE_URL: z
    .string()
    .min(1, "DATABASE_URL is required")
    .url("DATABASE_URL must be a valid URL"),

  // JWT
  JWT_ACCESS_SECRET: z
    .string()
    .min(32, "JWT_ACCESS_SECRET must be at least 32 characters"),
  JWT_REFRESH_SECRET: z
    .string()
    .min(32, "JWT_REFRESH_SECRET must be at least 32 characters"),

  // AI — optional; chatbot falls back to Gemini, then built-in KB
  OPENAI_API_KEY: z.string().default(""),

  // Google Gemini — free tier, no credit card needed (aistudio.google.com)
  GEMINI_API_KEY: z.string().default(""),

  // Weather — optional
  OPENWEATHER_API_KEY: z.string().default(""),

  // Server
  PORT: z
    .string()
    .default("4000")
    .transform((val) => parseInt(val, 10))
    .refine((val) => !Number.isNaN(val) && val > 0 && val < 65536, {
      message: "PORT must be a valid port number (1-65535)",
    }),

  NODE_ENV: z
    .enum(["development", "production", "test"])
    .default("development"),
});

export type Env = z.infer<typeof envSchema>;

function validateEnv(): Env {
  const result = envSchema.safeParse(process.env);

  if (!result.success) {
    const formatted = result.error.issues
      .map((issue) => `  • ${issue.path.join(".")}: ${issue.message}`)
      .join("\n");

    console.error(
      `\n[env] ❌ Invalid environment variables:\n${formatted}\n\n` +
        `  Tip: copy backend/.env.example to backend/.env and fill in the values.\n`
    );
    process.exit(1);
  }

  return result.data;
}

export const env = validateEnv();
