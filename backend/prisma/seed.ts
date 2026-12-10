import { config } from "dotenv";
import { fileURLToPath } from "node:url";
import bcrypt from "bcryptjs";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { Pool } from "pg";

config({ path: fileURLToPath(new URL("../.env", import.meta.url)) });
config({ path: fileURLToPath(new URL("../../.env", import.meta.url)) });

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) throw new Error("DATABASE_URL is required for reference-data seeding.");
const pool = new Pool({ connectionString: databaseUrl });
const prisma = new PrismaClient({ adapter: new PrismaPg(pool) });

const categories = [
  ["programming", "Programming"],
  ["reading", "Reading"],
  ["writing", "Writing"],
  ["fitness", "Fitness"],
  ["planning", "Planning"],
  ["design", "Design"],
  ["learning", "Learning"],
  ["focus", "Focus"],
] as const;
const placementNames = ["Champion", "Vanguard", "Elite", "Pathfinder", "Trailblazer", "Sentinel", "Momentum", "Steadfast", "Ascender", "Challenger"];

async function seedReferenceData(): Promise<void> {
  for (const [slug, name] of categories) {
    await prisma.taskCategory.upsert({ where: { slug }, create: { slug, name }, update: { name } });
  }
  for (const [index, name] of placementNames.entries()) {
    const rank = index + 1;
    const code = `WEEKLY_RANK_${rank}`;
    await prisma.badge.upsert({
      where: { code },
      create: { code, name, description: `Permanent badge for official weekly placement #${rank}.`, kind: "WEEKLY_PLACEMENT", placementRank: rank },
      update: { name, description: `Permanent badge for official weekly placement #${rank}.`, kind: "WEEKLY_PLACEMENT", placementRank: rank },
    });
  }
  await prisma.appSetting.createMany({
    data: [
      { key: "penalty_kill_switch", updatedAt: new Date(), value: { enabled: false, description: "Server-side penalty candidate kill switch; charging is separately unavailable." } },
      { key: "features", updatedAt: new Date(), value: { coach: true, social: true, financialCharging: false, subscriptions: false } },
      { key: "scoring_policy", updatedAt: new Date(), value: { version: "provisional-v1", completionHonesty: 1, honestFailureHonesty: 2, missedHonesty: -5, completionPoints: 70, completionXp: 10, honestFailureXp: 5, focusDailyCapMinutes: 300, focusPointsPerHour: 30 } },
      { key: "financial_consent_policy", updatedAt: new Date(), value: { version: "consent-v1", amountMinor: 300, currency: "USD", reviewWindowHours: 72 } },
      { key: "scheduler", updatedAt: new Date(), value: { weekStart: "MONDAY_UTC", deadlineSweepMinutes: 5, finalizationReviewNote: "Jobs are idempotent; manual review may rerun them." } },
    ],
    skipDuplicates: true,
  });

  if (process.env.SEED_REFERENCE_CHALLENGES !== "false") {
    const now = new Date();
    const definitions = [
      { id: "20000000-0000-4000-8000-000000000001", title: "Thirty Days of Sustainable Coding", description: "Optional small, reviewable coding sessions with rest days and no ranked-slot bypass.", category: "Programming", rules: ["Choose a realistic session", "Record what you learned", "Rest days are allowed"], days: 30 },
      { id: "20000000-0000-4000-8000-000000000002", title: "Seven-Day Reading Reset", description: "Optional consistent reading with short private reflections.", category: "Reading", rules: ["Read for at least twenty minutes", "Write one private takeaway", "Participation never bypasses mission limits"], days: 7 },
    ];
    for (const definition of definitions) {
      await prisma.challenge.upsert({
        where: { id: definition.id },
        create: {
          id: definition.id,
          title: definition.title,
          description: definition.description,
          category: definition.category,
          rules: [...definition.rules],
          startsAt: now,
          endsAt: new Date(now.getTime() + definition.days * 86_400_000),
          status: "ACTIVE",
        },
        update: { title: definition.title, description: definition.description, category: definition.category, rules: [...definition.rules] },
      });
    }
  }

  const adminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const adminPassword = process.env.ADMIN_PASSWORD;
  if (!adminEmail && !adminPassword) return;
  if (!adminEmail || !adminPassword) throw new Error("ADMIN_EMAIL and ADMIN_PASSWORD must be supplied together.");
  if (adminPassword.length < 12 || Buffer.byteLength(adminPassword, "utf8") > 72) throw new Error("ADMIN_PASSWORD must contain 12-72 UTF-8 bytes.");
  const existing = await prisma.user.findUnique({ where: { email: adminEmail }, include: { profile: true } });
  if (existing) {
    if (existing.role !== "ADMIN") throw new Error("The ADMIN_EMAIL account already exists as a non-admin; no silent role promotion was performed.");
    return;
  }
  const username = process.env.ADMIN_USERNAME?.trim() || `admin_${Date.now().toString(36)}`;
  await prisma.user.create({
    data: {
      email: adminEmail,
      passwordHash: await bcrypt.hash(adminPassword, 12),
      role: "ADMIN",
      verifiedAt: new Date(),
      profile: { create: { username, name: process.env.ADMIN_NAME?.trim() || "Honora Administrator", timezone: process.env.ADMIN_TIMEZONE || "UTC" } },
      settings: { create: { timezone: process.env.ADMIN_TIMEZONE || "UTC", privacyPrefs: { publicProfile: false, showStats: false, aiConsent: false } } },
      streak: { create: {} },
    },
  });
}

try {
  await seedReferenceData();
  console.log("Reference categories, ten placement badges, policies and optional curated challenges are present.");
} finally {
  // PrismaPg owns disposal of the pool supplied to its adapter.
  await prisma.$disconnect();
}
