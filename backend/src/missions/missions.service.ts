import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { isValidTimeZone, localDateKey, prospectiveTimezone, startOfWeekUtc } from "../common/date.util.js";
import { lockTask, lockUser, utcDate, type Transaction } from "../common/database.util.js";
import { objectValue, toMission, toSettings } from "../common/presenters.js";
import { configuredScoringPolicy } from "../common/policy.util.js";
import { createPenaltyCandidateIfNeeded } from "../common/accountability.util.js";
import type { Mission, Settings } from "../common/types.js";
import { PrismaService } from "../database/prisma.service.js";
import type { OnboardingDto, OutcomeDto } from "./mission.dto.js";
import {
  consistencyPercentage,
  isStructurallyRanked,
  nextRankedSlot,
  nextStreak,
} from "./mission.rules.js";

const serializable = { isolationLevel: Prisma.TransactionIsolationLevel.Serializable } as const;

@Injectable()
export class MissionsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(userId: string): Promise<Mission[]> {
    const records = await this.prisma.task.findMany({
      where: { userId },
      include: { category: true },
      orderBy: { createdAt: "desc" },
      take: 200,
    });
    return records.map(toMission);
  }

  async get(userId: string, id: string): Promise<Mission> {
    return toMission(await this.findOwned(this.prisma, userId, id));
  }

  async accept(userId: string, id: string): Promise<Mission> {
    return this.prisma.$transaction(async (tx) => {
      await lockUser(tx, userId);
      const mission = await this.findOwned(tx, userId, id);
      if (mission.status === "ACCEPTED") return toMission(mission);
      if (mission.status !== "OFFERED") throw new ConflictException("Only an OFFERED mission can be accepted.");
      if (mission.dueAt.getTime() <= Date.now()) throw new ConflictException("This offer has expired; request a new offer.");

      const now = new Date();
      const profile = await tx.userProfile.findUniqueOrThrow({ where: { userId } });
      const latestRanked = await tx.task.findFirst({
        where: { userId, rankingSlot: { not: null }, acceptedAt: { not: null } },
        orderBy: { acceptedAt: "desc" },
        select: { localDate: true, timezoneSnapshot: true },
      });
      const rankingTimezone = prospectiveTimezone(profile.timezone, latestRanked, now);
      const localDate = localDateKey(now, rankingTimezone);
      const weekStart = startOfWeekUtc(now);
      const ranked = mission.rankingEligible && isStructurallyRanked(mission.source, mission.plannedMinutes);
      let slot: number | null = null;
      if (ranked) {
        const used = await tx.task.findMany({
          where: { userId, localDate: utcDate(localDate), rankingSlot: { not: null }, status: { notIn: ["OFFERED", "CANCELLED"] } },
          select: { rankingSlot: true },
        });
        slot = nextRankedSlot(used.flatMap((row) => row.rankingSlot === null ? [] : [row.rankingSlot]));
        if (slot === null) {
          throw new ConflictException("Daily ranked mission limit reached (5/5). The sixth mission was not accepted or converted to personal work.");
        }
      }
      const updated = await tx.task.update({
        where: { id },
        data: {
          status: "ACCEPTED",
          acceptedAt: now,
          localDate: utcDate(localDate),
          timezoneSnapshot: rankingTimezone,
          weekStart,
          rankingEligible: ranked,
          rankingSlot: slot,
          logs: {
            create: {
              actorId: userId,
              event: "ACCEPTED",
              fromStatus: "OFFERED",
              toStatus: "ACCEPTED",
              idempotencyKey: `accept:${mission.id}`,
              metadata: { ranked, localDate, timezone: rankingTimezone },
            },
          },
        },
        include: { category: true },
      });
      if (ranked) {
        await tx.weeklyLeaderboard.upsert({
          where: { userId_weekStart: { userId, weekStart } },
          create: { userId, weekStart, acceptedCount: 1 },
          update: { acceptedCount: { increment: 1 } },
        });
      }
      return toMission(updated);
    }, serializable);
  }

  async decline(userId: string, id: string): Promise<Mission> {
    return this.prisma.$transaction(async (tx) => {
      await lockTask(tx, id);
      const mission = await this.findOwned(tx, userId, id);
      if (mission.status !== "OFFERED") throw new ConflictException("Only an OFFERED mission can be declined.");
      const updated = await tx.task.update({
        where: { id },
        data: {
          status: "CANCELLED",
          rankingSlot: null,
          rankingEligible: false,
          logs: { create: { actorId: userId, event: "DECLINED", fromStatus: "OFFERED", toStatus: "CANCELLED", idempotencyKey: `decline:${mission.id}` } },
        },
        include: { category: true },
      });
      return toMission(updated);
    }, serializable);
  }

  async reportOutcome(userId: string, id: string, input: OutcomeDto): Promise<Mission> {
    const key = `outcome:${userId}:${input.idempotencyKey.trim()}`;
    try {
      return await this.prisma.$transaction(async (tx) => {
        await lockTask(tx, id);
        const previous = await tx.taskLog.findUnique({ where: { idempotencyKey: key }, include: { task: { include: { category: true } } } });
        if (previous) {
          const previousOutcome = previous.event === "OUTCOME_COMPLETED" ? "COMPLETED" : "FAILED";
          if (previous.taskId !== id || previous.task.userId !== userId || previousOutcome !== input.outcome) {
            throw new ConflictException("This idempotencyKey was already used for a different mission or outcome.");
          }
          return toMission(previous.task);
        }

        await lockUser(tx, userId);
        const mission = await this.findOwned(tx, userId, id);
        if (mission.status !== "ACCEPTED") {
          throw new ConflictException("An outcome can be reported only once from ACCEPTED; no additional points were awarded.");
        }
        const now = new Date();
        if (input.outcome === "COMPLETED" && mission.dueAt.getTime() < now.getTime()) {
          throw new ConflictException("The deadline has passed. Submit POST /v1/reports with targetTaskId and kind=review; an administrator must restore acceptance with a new deadline before completion can be recorded.");
        }
        const ranked = mission.rankingEligible && mission.rankingSlot !== null && isStructurallyRanked(mission.source, mission.plannedMinutes);
        const event = input.outcome === "COMPLETED" ? "OUTCOME_COMPLETED" : "OUTCOME_FAILED";
        const taskLog = await tx.taskLog.create({
          data: {
            taskId: id,
            actorId: userId,
            event,
            fromStatus: "ACCEPTED",
            toStatus: input.outcome,
            idempotencyKey: key,
            note: input.reflection?.trim() || null,
            metadata: { ranked, selfReported: true },
          },
        });
        const updated = await tx.task.update({
          where: { id },
          data: { status: input.outcome, reflection: input.reflection?.trim() || null, finishedAt: now },
          include: { category: true },
        });

        if (ranked) {
          await this.applyRankedOutcome(tx, userId, mission.weekStart!, mission.localDate!, taskLog.id, input.outcome);
        }
        await tx.notification.create({
          data: {
            userId,
            type: "OUTCOME",
            title: input.outcome === "COMPLETED" ? "Completion self-report recorded" : "Honest failure recorded",
            body: input.outcome === "COMPLETED"
              ? "The outcome was saved once. Completion is self-reported, not independently verified."
              : "The outcome was saved once with no completion or weekly ranking credit.",
            href: `/app/missions/${id}`,
            eventKey: `outcome-notification:${taskLog.id}`,
          },
        });
        return toMission(updated);
      }, serializable);
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
        const existing = await this.prisma.taskLog.findUnique({ where: { idempotencyKey: key }, include: { task: { include: { category: true } } } });
        const expectedEvent = input.outcome === "COMPLETED" ? "OUTCOME_COMPLETED" : "OUTCOME_FAILED";
        if (existing?.taskId === id && existing.task.userId === userId && existing.event === expectedEvent) return toMission(existing.task);
        if (existing) throw new ConflictException("This idempotencyKey was already used for a different mission or outcome.");
      }
      throw error;
    }
  }

  async completeOnboarding(userId: string, input: OnboardingDto): Promise<{ settings: Settings; missions: Mission[] }> {
    if (input.goals.length > 20 || input.interests.length > 20) throw new BadRequestException("At most 20 goals and 20 interests are allowed.");
    if (input.timezone && !isValidTimeZone(input.timezone)) throw new BadRequestException("timezone must be a valid IANA identifier.");
    const settings = await this.prisma.$transaction(async (tx) => {
      const existing = await tx.userSettings.findUniqueOrThrow({ where: { userId } });
      const notifications = objectValue(existing.notificationPrefs);
      const privacy = { ...objectValue(existing.privacyPrefs), ...input.privacy };
      const updated = await tx.userSettings.update({
        where: { userId },
        data: {
          ...(input.timezone ? { timezone: input.timezone } : {}),
          notificationPrefs: {
            ...notifications,
            onboarding: {
              goals: input.goals,
              interests: input.interests,
              schedule: { ...input.schedule },
              privacy: { ...privacy },
              completedAt: new Date().toISOString(),
            },
          } as Prisma.InputJsonValue,
          privacyPrefs: privacy as Prisma.InputJsonValue,
        },
      });
      if (input.timezone) await tx.userProfile.update({ where: { userId }, data: { timezone: input.timezone } });
      return toSettings(updated);
    });

    const available = input.schedule.availableMinutes ?? 90;
    const primaryMinutes = available > 60 ? Math.min(120, Math.max(61, available)) : Math.min(60, available);
    const secondaryMinutes = available >= 75 ? 75 : Math.min(60, available);
    const categorySlug = this.preferredCategory([...input.goals, ...input.interests].join(" "));
    const categories = await this.prisma.taskCategory.findMany({ where: { active: true } });
    const primary = categories.find((category) => category.slug === categorySlug) ?? categories.find((category) => category.slug === "learning");
    const planning = categories.find((category) => category.slug === "planning") ?? primary;
    if (!primary || !planning) throw new BadRequestException("Reference mission categories have not been seeded.");
    const interest = input.interests[0]?.trim() || input.goals[0]?.trim() || "your selected goal";
    const templates = [
      { slug: "primary", categoryId: primary.id, title: `Deep-work practice for ${interest}`.slice(0, 180), minutes: primaryMinutes, description: "Work on one concrete learning or project outcome, then record a private reflection." },
      { slug: "secondary", categoryId: primary.id, title: `Review and apply ${interest}`.slice(0, 180), minutes: secondaryMinutes, description: "Review recent material and apply it to a small, realistic exercise." },
      { slug: "planning", categoryId: planning.id, title: "Plan the next sustainable commitment", minutes: Math.min(60, Math.max(5, available)), description: "Choose a realistic next action and preserve buffer time. This offer is non-ranked at exactly 60 minutes or less." },
    ];
    const missions: Mission[] = [];
    for (const [index, template] of templates.entries()) {
      const eventKey = `onboarding-v1:${userId}:${template.slug}`;
      const alreadyCreated = await this.prisma.taskLog.findUnique({ where: { idempotencyKey: eventKey } });
      if (alreadyCreated) continue;
      const dueAt = new Date(Date.now() + (24 + index * 2) * 3_600_000);
      const created = await this.prisma.task.create({
        data: {
          userId,
          categoryId: template.categoryId,
          title: template.title,
          description: template.description,
          expectedOutcome: "A self-reported result and a brief private reflection.",
          checklist: ["Choose a feasible scope", "Work without multitasking", "Record the outcome honestly"],
          source: "PLATFORM",
          plannedMinutes: template.minutes,
          dueAt,
          rankingEligible: isStructurallyRanked("PLATFORM", template.minutes),
          difficulty: template.minutes >= 90 ? "DEEP" : template.minutes >= 60 ? "STEADY" : "GENTLE",
          logs: { create: { actorId: userId, event: "OFFER_CREATED", toStatus: "OFFERED", idempotencyKey: eventKey, metadata: { onboarding: true } } },
        },
        include: { category: true },
      });
      missions.push(toMission(created));
    }
    return { settings, missions };
  }

  async sweepDeadlines(now = new Date()): Promise<number> {
    const candidates = await this.prisma.task.findMany({ where: { status: "ACCEPTED", dueAt: { lt: now } }, select: { id: true, userId: true }, take: 100 });
    let processed = 0;
    for (const candidate of candidates) {
      const changed = await this.prisma.$transaction(async (tx) => {
        await lockTask(tx, candidate.id);
        const task = await tx.task.findUnique({ where: { id: candidate.id } });
        if (!task || task.status !== "ACCEPTED" || task.dueAt >= now) return false;
        await lockUser(tx, task.userId);
        const log = await tx.taskLog.create({ data: { taskId: task.id, event: "MARKED_MISSED", fromStatus: "ACCEPTED", toStatus: "MISSED", idempotencyKey: `missed:${task.id}`, metadata: { deadlineSweep: true } } });
        await tx.task.update({ where: { id: task.id }, data: { status: "MISSED", finishedAt: now } });
        if (task.rankingEligible && task.rankingSlot !== null) {
          const policy = await configuredScoringPolicy(tx);
          const profile = await tx.userProfile.findUniqueOrThrow({ where: { userId: task.userId } });
          const balanceAfter = profile.honestyScore + policy.missedHonesty;
          const [resolved, completed] = await Promise.all([
            tx.task.count({ where: { userId: task.userId, rankingSlot: { not: null }, status: { in: ["COMPLETED", "FAILED", "MISSED"] } } }),
            tx.task.count({ where: { userId: task.userId, rankingSlot: { not: null }, status: "COMPLETED" } }),
          ]);
          await tx.userProfile.update({ where: { userId: task.userId }, data: { honestyScore: balanceAfter, consistencyScore: consistencyPercentage(completed, resolved) } });
          const honesty = await tx.honestyLog.create({ data: { userId: task.userId, taskLogId: log.id, delta: policy.missedHonesty, balanceAfter, reason: "MISSION_MISSED", eventKey: `missed-honesty:${task.id}`, policyVersion: policy.version } });
          await createPenaltyCandidateIfNeeded(tx, task.userId, profile.honestyScore, balanceAfter, honesty.id);
        }
        await tx.notification.create({ data: { userId: task.userId, type: "DEADLINE", title: "Mission marked missed", body: "The accepted deadline passed without an outcome. This is not a fraud finding; you may request a review.", href: `/app/missions/${task.id}`, eventKey: `missed-notification:${task.id}` } });
        return true;
      }, serializable);
      if (changed) processed += 1;
    }
    return processed;
  }

  private async applyRankedOutcome(tx: Transaction, userId: string, weekStart: Date, localDate: Date, taskLogId: string, outcome: "COMPLETED" | "FAILED"): Promise<void> {
    const policy = await configuredScoringPolicy(tx);
    const profile = await tx.userProfile.findUniqueOrThrow({ where: { userId } });
    const honestyDelta = outcome === "COMPLETED" ? policy.completionHonesty : policy.honestFailureHonesty;
    const xpDelta = outcome === "COMPLETED" ? policy.completionXp : policy.honestFailureXp;
    const balanceAfter = profile.honestyScore + honestyDelta;
    const xpAfter = Number(profile.xp) + xpDelta;
    const [resolved, completed] = await Promise.all([
      tx.task.count({ where: { userId, rankingSlot: { not: null }, status: { in: ["COMPLETED", "FAILED", "MISSED"] } } }),
      tx.task.count({ where: { userId, rankingSlot: { not: null }, status: "COMPLETED" } }),
    ]);
    await tx.userProfile.update({
      where: { userId },
      data: {
        honestyScore: balanceAfter,
        xp: BigInt(xpAfter),
        level: Math.floor(xpAfter / 1000) + 1,
        disciplineScore: { increment: outcome === "COMPLETED" ? 10 : 2 },
        consistencyScore: consistencyPercentage(completed, resolved),
      },
    });
    await tx.honestyLog.create({ data: { userId, taskLogId, delta: honestyDelta, balanceAfter, reason: outcome === "COMPLETED" ? "MISSION_COMPLETED" : "MISSION_FAILED", eventKey: `outcome-honesty:${taskLogId}`, actorId: userId, policyVersion: policy.version } });
    await tx.xpLog.create({ data: { userId, taskLogId, delta: xpDelta, reason: outcome === "COMPLETED" ? "RANKED_MISSION_COMPLETED" : "RANKED_MISSION_HONEST_FAILURE", eventKey: `outcome-xp:${taskLogId}` } });
    await tx.weeklyLeaderboard.upsert({
      where: { userId_weekStart: { userId, weekStart } },
      create: { userId, weekStart, completedCount: outcome === "COMPLETED" ? 1 : 0, score: outcome === "COMPLETED" ? policy.completionPoints : 0, weeklyXp: BigInt(xpDelta) },
      update: { completedCount: outcome === "COMPLETED" ? { increment: 1 } : undefined, score: outcome === "COMPLETED" ? { increment: policy.completionPoints } : undefined, weeklyXp: { increment: xpDelta } },
    });
    if (outcome === "COMPLETED") {
      const date = localDate.toISOString().slice(0, 10);
      const streak = await tx.streak.findUnique({ where: { userId } });
      const next = nextStreak(streak?.currentDays ?? 0, streak?.longestDays ?? 0, streak?.lastEligibleDate?.toISOString().slice(0, 10) ?? null, date);
      await tx.streak.upsert({ where: { userId }, create: { userId, ...next, lastEligibleDate: localDate }, update: { ...next, lastEligibleDate: localDate } });
    }
  }

  private preferredCategory(text: string): string {
    const value = text.toLowerCase();
    if (/code|coding|program|software|java|developer|api|project/.test(value)) return "programming";
    if (/read|book|article/.test(value)) return "reading";
    if (/write|writing|essay/.test(value)) return "writing";
    if (/fitness|exercise|health|run|gym/.test(value)) return "fitness";
    if (/design|ux|ui|accessib/.test(value)) return "design";
    if (/plan|organize|productiv/.test(value)) return "planning";
    return "learning";
  }

  private async findOwned(tx: Transaction | PrismaService, userId: string, id: string) {
    const mission = await tx.task.findFirst({ where: { id, userId }, include: { category: true } });
    if (!mission) throw new NotFoundException("Mission not found for the authenticated user.");
    return mission;
  }
}
