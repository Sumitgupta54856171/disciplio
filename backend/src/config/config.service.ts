import { Injectable } from "@nestjs/common";

export interface AppConfig {
  nodeEnv: string;
  production: boolean;
  port: number;
  host: string;
  databaseUrl: string;
  redisUrl: string;
  jwtSecret: string;
  accessTokenTtlSeconds: number;
  refreshTokenTtlSeconds: number;
  verificationTokenTtlSeconds: number;
  resetTokenTtlSeconds: number;
  bcryptRounds: number;
  cookieSecure: boolean;
  cookieDomain?: string;
  corsOrigins: string[];
  appUrl: string;
  requireEmailVerification: boolean;
  emailMode: "console" | "smtp";
  smtpHost?: string;
  smtpPort: number;
  smtpSecure: boolean;
  smtpUser?: string;
  smtpPassword?: string;
  emailFrom?: string;
  trustProxy: boolean;
}

function booleanEnv(name: string, fallback: boolean): boolean {
  const value = process.env[name];
  if (value === undefined || value === "") return fallback;
  if (value === "true") return true;
  if (value === "false") return false;
  throw new Error(`${name} must be true or false.`);
}

function integerEnv(name: string, fallback: number, min: number, max: number): number {
  const value = process.env[name];
  const parsed = value === undefined || value === "" ? fallback : Number(value);
  if (!Number.isInteger(parsed) || parsed < min || parsed > max) {
    throw new Error(`${name} must be an integer between ${min} and ${max}.`);
  }
  return parsed;
}

function required(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`${name} is required.`);
  return value;
}

@Injectable()
export class ConfigService {
  readonly values: AppConfig;

  constructor() {
    const nodeEnv = process.env.NODE_ENV?.trim() || "development";
    const production = nodeEnv === "production";
    const jwtSecret = required("JWT_SECRET");
    if (jwtSecret.length < 32) throw new Error("JWT_SECRET must contain at least 32 characters.");
    if (jwtSecret.includes("replace-with")) throw new Error("JWT_SECRET still contains the documented placeholder.");

    const databaseUrl = required("DATABASE_URL");
    if (!databaseUrl.startsWith("postgresql://") && !databaseUrl.startsWith("postgres://")) {
      throw new Error("DATABASE_URL must be a PostgreSQL connection URL.");
    }
    const redisUrl = required("REDIS_URL");
    const emailMode = (process.env.EMAIL_MODE || (production ? "smtp" : "console")) as AppConfig["emailMode"];
    if (emailMode !== "console" && emailMode !== "smtp") throw new Error("EMAIL_MODE must be console or smtp.");
    if (production && emailMode !== "smtp") throw new Error("Production email delivery must use SMTP.");

    const corsOrigins = (process.env.CORS_ORIGINS || (production ? "" : "http://localhost:3000"))
      .split(",")
      .map((origin) => origin.trim().replace(/\/$/, ""))
      .filter(Boolean);
    if (corsOrigins.length === 0 || corsOrigins.includes("*")) {
      throw new Error("CORS_ORIGINS must contain explicit comma-separated origins and cannot contain *.");
    }
    const cookieSecure = booleanEnv("COOKIE_SECURE", production);
    if (production && !cookieSecure) throw new Error("COOKIE_SECURE cannot be false in production.");

    const smtpHost = process.env.SMTP_HOST?.trim();
    const emailFrom = process.env.EMAIL_FROM?.trim();
    if (emailMode === "smtp" && (!smtpHost || !emailFrom)) {
      throw new Error("SMTP_HOST and EMAIL_FROM are required when EMAIL_MODE=smtp.");
    }

    this.values = {
      nodeEnv,
      production,
      port: integerEnv("PORT", 3001, 1, 65535),
      host: process.env.HOST || "0.0.0.0",
      databaseUrl,
      redisUrl,
      jwtSecret,
      accessTokenTtlSeconds: integerEnv("ACCESS_TOKEN_TTL_SECONDS", 900, 60, 3600),
      refreshTokenTtlSeconds: integerEnv("REFRESH_TOKEN_TTL_SECONDS", 2_592_000, 3600, 31_536_000),
      verificationTokenTtlSeconds: integerEnv("VERIFICATION_TOKEN_TTL_SECONDS", 86_400, 300, 604_800),
      resetTokenTtlSeconds: integerEnv("RESET_TOKEN_TTL_SECONDS", 3600, 300, 86_400),
      bcryptRounds: integerEnv("BCRYPT_ROUNDS", 12, 10, 15),
      cookieSecure,
      cookieDomain: process.env.COOKIE_DOMAIN?.trim() || undefined,
      corsOrigins,
      appUrl: (process.env.APP_URL || (production ? "" : "http://localhost:3000")).replace(/\/$/, ""),
      requireEmailVerification: booleanEnv("REQUIRE_EMAIL_VERIFICATION", production),
      emailMode,
      smtpHost,
      smtpPort: integerEnv("SMTP_PORT", 587, 1, 65535),
      smtpSecure: booleanEnv("SMTP_SECURE", false),
      smtpUser: process.env.SMTP_USER?.trim() || undefined,
      smtpPassword: process.env.SMTP_PASSWORD || undefined,
      emailFrom,
      trustProxy: booleanEnv("TRUST_PROXY", false),
    };
    if (!this.values.appUrl) throw new Error("APP_URL is required in production.");
  }
}
