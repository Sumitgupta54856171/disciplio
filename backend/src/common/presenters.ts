import { Prisma } from "@prisma/client";
import type {
  AppNotification,
  Challenge,
  FocusSession,
  Mission,
  Profile,
  Settings,
} from "./types.js";
import { boundedActiveSeconds } from "../focus/focus.rules.js";
import { localDateKey } from "./date.util.js";

export const accountInclude = { profile: true, streak: true } as const;
export type AccountRecord = Prisma.UserGetPayload<{ include: typeof accountInclude }>;
export type MissionRecord = Prisma.TaskGetPayload<{ include: { category: true } }>;
export type FocusRecord = Prisma.FocusSessionGetPayload<object>;

export function numberValue(value: unknown): number {
  if (value === null || value === undefined) return 0;
  return Number(value);
}

export function nullableNumber(value: unknown): number | null {
  return value === null || value === undefined ? null : Number(value);
}

export function dateOnly(value: Date | null): string | null {
  return value ? value.toISOString().slice(0, 10) : null;
}

export function objectValue(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

export function stringArray(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];
}

export function toProfile(account: AccountRecord, weeklyRank: number | null = null): Profile {
  if (!account.profile) throw new Error("User profile is missing.");
  const today = localDateKey(new Date(), account.profile.timezone);
  const yesterdayDate = new Date();
  yesterdayDate.setUTCDate(yesterdayDate.getUTCDate() - 1);
  const yesterday = localDateKey(yesterdayDate, account.profile.timezone);
  const lastEligible = account.streak?.lastEligibleDate?.toISOString().slice(0, 10) ?? null;
  const currentStreak = lastEligible === today || lastEligible === yesterday ? account.streak?.currentDays ?? 0 : 0;
  return {
    id: account.id,
    username: account.profile.username,
    name: account.profile.name,
    email: account.email,
    bio: account.profile.bio,
    country: account.profile.country,
    timezone: account.profile.timezone,
    avatarUrl: null,
    honestyScore: account.profile.honestyScore,
    disciplineScore: account.profile.disciplineScore,
    xp: Number(account.profile.xp),
    level: account.profile.level,
    streak: currentStreak,
    longestStreak: account.streak?.longestDays ?? 0,
    consistency: nullableNumber(account.profile.consistencyScore),
    weeklyRank,
  };
}

export function toMission(record: MissionRecord): Mission {
  const difficulty = { GENTLE: "Gentle", STEADY: "Steady", DEEP: "Deep" } as const;
  return {
    id: record.id,
    title: record.title,
    description: record.description,
    category: record.category.name,
    source: record.source,
    status: record.status,
    plannedMinutes: record.plannedMinutes,
    dueAt: record.dueAt.toISOString(),
    acceptedAt: record.acceptedAt?.toISOString() ?? null,
    expectedOutcome: record.expectedOutcome,
    checklist: stringArray(record.checklist),
    rankingEligible: record.rankingEligible,
    rankingSlot: record.rankingSlot,
    localDate: dateOnly(record.localDate),
    difficulty: difficulty[record.difficulty],
    reflection: record.reflection,
  };
}

export function toFocus(record: FocusRecord, at = new Date()): FocusSession {
  return {
    id: record.id,
    missionId: record.taskId,
    mode: record.mode,
    status: record.status,
    plannedMinutes: record.plannedMinutes,
    activeSeconds: boundedActiveSeconds(record, at),
    startedAt: record.startedAt.toISOString(),
    endedAt: record.endedAt?.toISOString() ?? null,
  };
}

export function toSettings(record: Prisma.UserSettingsGetPayload<object>): Settings {
  const notifications = objectValue(record.notificationPrefs);
  const privacy = objectValue(record.privacyPrefs);
  return {
    theme: record.theme === "DARK" ? "dark" : "light",
    language: record.language,
    timezone: record.timezone,
    emailReminders: notifications.emailReminders !== false,
    deadlineReminders: notifications.deadlineReminders !== false,
    weeklyDigest: notifications.weeklyDigest !== false,
    publicProfile: privacy.publicProfile === true,
    showStats: privacy.showStats === true,
    aiConsent: privacy.aiConsent === true,
    financialConsent: record.financialConsent,
  };
}

export function toNotification(record: Prisma.NotificationGetPayload<object>): AppNotification {
  return {
    id: record.id,
    type: record.type,
    title: record.title,
    body: record.body,
    createdAt: record.createdAt.toISOString(),
    read: record.readAt !== null,
    href: record.href,
  };
}

export function toChallenge(
  record: Prisma.ChallengeGetPayload<{ include: { members: true; _count: { select: { members: true } } } }>,
  userId: string,
): Challenge {
  const membership = record.members.find((member) => member.userId === userId);
  const days = Math.max(1, Math.ceil((record.endsAt.getTime() - record.startsAt.getTime()) / 86_400_000));
  return {
    id: record.id,
    title: record.title,
    description: record.description,
    category: record.category ?? "General",
    startsAt: record.startsAt.toISOString(),
    endsAt: record.endsAt.toISOString(),
    durationLabel: `${days} day${days === 1 ? "" : "s"}`,
    progress: numberValue(membership?.progress),
    joined: membership?.status === "JOINED" || membership?.status === "COMPLETED",
    rules: stringArray(record.rules),
    participants: record._count.members,
  };
}
