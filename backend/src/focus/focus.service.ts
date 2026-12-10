import { ConflictException, Injectable, NotFoundException } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { localDateKey, prospectiveTimezone, startOfWeekUtc } from "../common/date.util.js";
import { lockFocusSession, lockUser, type Transaction } from "../common/database.util.js";
import { toFocus } from "../common/presenters.js";
import { configuredScoringPolicy } from "../common/policy.util.js";
import type { FocusSession } from "../common/types.js";
import { PrismaService } from "../database/prisma.service.js";
import type { CreateFocusSessionDto, UpdateFocusSessionDto } from "./focus.dto.js";
import { boundedActiveSeconds, dailyFocusBonus, focusModeForMinutes } from "./focus.rules.js";

const serializable = { isolationLevel: Prisma.TransactionIsolationLevel.Serializable } as const;

@Injectable()
export class FocusService {
  constructor(private readonly prisma: PrismaService) {}

  async list(userId: string): Promise<FocusSession[]> {
    const now = new Date();
    const records = await this.prisma.focusSession.findMany({ where: { userId }, orderBy: { startedAt: "desc" }, take: 200 });
    return records.map((record) => toFocus(record, now));
  }

  async start(userId: string, input: CreateFocusSessionDto): Promise<FocusSession> {
    return this.prisma.$transaction(async (tx) => {
      await lockUser(tx, userId);
      const unfinished = await tx.focusSession.findFirst({ where: { userId, status: { in: ["ACTIVE", "PAUSED"] } } });
      if (unfinished) throw new ConflictException(`Finish or resume the existing ${unfinished.status.toLowerCase()} focus session first.`);
      const taskId = input.missionId?.trim() || null;
      if (taskId) {
        const task = await tx.task.findFirst({ where: { id: taskId, userId }, select: { id: true } });
        if (!task) throw new NotFoundException("The associated mission was not found for the authenticated user.");
      }
      const profile = await tx.userProfile.findUniqueOrThrow({ where: { userId } });
      const now = new Date();
      const latestFocus = await tx.focusSession.findFirst({ where: { userId }, orderBy: { startedAt: "desc" }, select: { localDate: true, timezoneSnapshot: true } });
      const focusTimezone = prospectiveTimezone(profile.timezone, latestFocus, now);
      const created = await tx.focusSession.create({
        data: {
          userId,
          taskId,
          mode: focusModeForMinutes(input.plannedMinutes),
          plannedMinutes: input.plannedMinutes,
          startedAt: now,
          segmentStartedAt: now,
          localDate: new Date(`${localDateKey(now, focusTimezone)}T00:00:00.000Z`),
          timezoneSnapshot: focusTimezone,
          weekStart: startOfWeekUtc(now),
        },
      });
      return toFocus(created, now);
    }, serializable);
  }

  async update(userId: string, id: string, input: UpdateFocusSessionDto): Promise<FocusSession> {
    return this.prisma.$transaction(async (tx) => {
      await lockUser(tx, userId);
      await lockFocusSession(tx, id);
      const session = await tx.focusSession.findFirst({ where: { id, userId } });
      if (!session) throw new NotFoundException("Focus session not found for the authenticated user.");
      const now = new Date();
      if (input.action === "PAUSE") {
        if (session.status !== "ACTIVE") throw new ConflictException("Only an ACTIVE focus session can be paused.");
        const updated = await tx.focusSession.update({ where: { id }, data: { status: "PAUSED", activeSeconds: boundedActiveSeconds(session, now), segmentStartedAt: null } });
        return toFocus(updated, now);
      }
      if (input.action === "RESUME") {
        if (session.status !== "PAUSED") throw new ConflictException("Only a PAUSED focus session can be resumed.");
        if (boundedActiveSeconds(session, now) >= session.plannedMinutes * 60) throw new ConflictException("The planned focus duration is exhausted; finish this session.");
        const updated = await tx.focusSession.update({ where: { id }, data: { status: "ACTIVE", segmentStartedAt: now } });
        return toFocus(updated, now);
      }
      if (session.status === "COMPLETED") throw new ConflictException("This focus session has already been finished.");
      const activeSeconds = boundedActiveSeconds(session, now);
      const before = await tx.focusSession.aggregate({ where: { userId, status: "COMPLETED", localDate: session.localDate, weekStart: session.weekStart }, _sum: { activeSeconds: true } });
      const beforeSeconds = before._sum.activeSeconds ?? 0;
      const updated = await tx.focusSession.update({ where: { id }, data: { status: "COMPLETED", activeSeconds, segmentStartedAt: null, endedAt: now } });
      const policy = await configuredScoringPolicy(tx);
      await this.applyFocusToWeek(tx, userId, session.weekStart, beforeSeconds, beforeSeconds + activeSeconds, policy.focusDailyCapMinutes, policy.focusPointsPerHour);
      return toFocus(updated, now);
    }, serializable);
  }

  private async applyFocusToWeek(tx: Transaction, userId: string, weekStart: Date, beforeSeconds: number, afterSeconds: number, capMinutes: number, pointsPerHour: number): Promise<void> {
    const scoreDelta = dailyFocusBonus(afterSeconds, capMinutes, pointsPerHour) - dailyFocusBonus(beforeSeconds, capMinutes, pointsPerHour);
    const minutesDelta = Math.floor(afterSeconds / 60) - Math.floor(beforeSeconds / 60);
    if (scoreDelta === 0 && minutesDelta === 0) return;
    await tx.weeklyLeaderboard.upsert({
      where: { userId_weekStart: { userId, weekStart } },
      create: { userId, weekStart, score: Math.max(0, scoreDelta), focusMinutes: Math.max(0, minutesDelta) },
      update: { score: { increment: scoreDelta }, focusMinutes: { increment: minutesDelta } },
    });
  }
}
