import { BadRequestException, Injectable } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { addDays, localDateKey, prospectiveTimezone, startOfWeekUtc } from "../common/date.util.js";
import { utcDate } from "../common/database.util.js";
import { numberValue, objectValue } from "../common/presenters.js";
import type { Badges, HallOfFame, Leaderboard, Stats } from "../common/types.js";
import { PrismaService } from "../database/prisma.service.js";
import { compareLeaderboard } from "../missions/mission.rules.js";

const serializable = { isolationLevel: Prisma.TransactionIsolationLevel.Serializable } as const;

@Injectable()
export class ReputationService {
  constructor(private readonly prisma: PrismaService) {}

  async snapshot(userId: string): Promise<{
    stats: Stats;
    honesty: { score: number; threshold: 700; events: Array<{ id: string; delta: number; balanceAfter: number; reason: string; createdAt: string; policyVersion: string; taskId: string | null }> };
    leaderboard: Leaderboard;
    badges: Badges;
    hallOfFame: HallOfFame;
    currentRank: number | null;
  }> {
    const now = new Date();
    const weekStart = startOfWeekUtc(now);
    const profile = await this.prisma.userProfile.findUniqueOrThrow({ where: { userId } });
    const latestRanked = await this.prisma.task.findFirst({
      where: { userId, rankingSlot: { not: null }, acceptedAt: { not: null } },
      orderBy: { acceptedAt: "desc" },
      select: { localDate: true, timezoneSnapshot: true },
    });
    const today = utcDate(localDateKey(now, prospectiveTimezone(profile.timezone, latestRanked, now)));
    const [slotsUsed, todayCompleted, focusRows, weeklyRows, honestyRows, badgeDefinitions, earnedBadges, hallRows] = await Promise.all([
      this.prisma.task.count({ where: { userId, localDate: today, rankingSlot: { not: null }, status: { notIn: ["OFFERED", "CANCELLED"] } } }),
      this.prisma.task.count({ where: { userId, localDate: today, rankingSlot: { not: null }, status: "COMPLETED" } }),
      this.prisma.focusSession.findMany({ where: { userId, status: "COMPLETED", weekStart }, select: { activeSeconds: true, localDate: true } }),
      this.prisma.weeklyLeaderboard.findMany({ where: { weekStart }, include: { user: { include: { profile: true, settings: true } } } }),
      this.prisma.honestyLog.findMany({ where: { userId }, include: { taskLog: { select: { taskId: true } } }, orderBy: { createdAt: "desc" }, take: 100 }),
      this.prisma.badge.findMany({ where: { active: true }, orderBy: { placementRank: "asc" } }),
      this.prisma.userBadge.findMany({ where: { userId }, include: { badge: true }, orderBy: { earnedAt: "desc" } }),
      this.prisma.yearlyHallOfFame.findMany({ where: { year: now.getUTCFullYear() }, include: { user: { include: { profile: true } } }, orderBy: { rank: "asc" } }),
    ]);
    const currentRow = weeklyRows.find((row) => row.userId === userId);
    const allSorted = weeklyRows.map((row) => ({
      userId: row.userId,
      score: numberValue(row.score),
      completedCount: row.completedCount,
      focusMinutes: row.focusMinutes,
      rank: row.rank,
      row,
    })).sort(compareLeaderboard);
    const liveRanks = new Map(allSorted.map((entry, index) => [entry.userId, index + 1]));
    const sorted = allSorted.filter((entry) => entry.userId === userId || objectValue(entry.row.user.settings?.privacyPrefs).showStats === true);
    const leaderboard: Leaderboard = {
      weekStart: weekStart.toISOString(),
      weekEnd: addDays(weekStart, 7).toISOString(),
      finalized: weeklyRows.length > 0 && weeklyRows.every((row) => row.finalizedAt !== null),
      entries: sorted.slice(0, 10).map((entry) => ({
        rank: entry.rank ?? liveRanks.get(entry.userId) ?? null,
        userId: entry.userId,
        username: entry.row.user.profile?.username ?? "Unavailable",
        name: entry.row.user.profile?.name ?? "Unavailable",
        country: entry.row.user.profile?.country ?? null,
        score: entry.score,
        completedCount: entry.completedCount,
        focusMinutes: entry.focusMinutes,
        isCurrentUser: entry.userId === userId,
      })),
    };
    const sortedCurrentIndex = allSorted.findIndex((entry) => entry.userId === userId);
    const currentRank = currentRow ? currentRow.rank ?? (sortedCurrentIndex >= 0 ? sortedCurrentIndex + 1 : null) : null;
    const focusMinutesWeek = Math.floor(focusRows.reduce((sum, row) => sum + row.activeSeconds, 0) / 60);
    const focusMinutesToday = Math.floor(focusRows.filter((row) => row.localDate.getTime() === today.getTime()).reduce((sum, row) => sum + row.activeSeconds, 0) / 60);
    const placement = badgeDefinitions.filter((badge) => badge.kind === "WEEKLY_PLACEMENT").map((badge) => {
      const earned = earnedBadges.find((candidate) => candidate.badgeId === badge.id);
      return {
        id: badge.id,
        code: badge.code,
        name: badge.name,
        rank: badge.placementRank!,
        description: badge.description,
        unlocked: earned !== undefined,
        ...(earned ? { earnedAt: earned.earnedAt.toISOString(), weekStart: earned.weekStart?.toISOString().slice(0, 10) } : {}),
      };
    });
    return {
      stats: {
        rankingSlotsUsed: slotsUsed,
        rankingSlotsLimit: 5,
        todayCompleted,
        weeklyScore: numberValue(currentRow?.score),
        focusMinutesToday,
        focusMinutesWeek,
      },
      honesty: {
        score: profile.honestyScore,
        threshold: 700,
        events: honestyRows.map((event) => ({ id: event.id, delta: event.delta, balanceAfter: event.balanceAfter, reason: event.reason, createdAt: event.createdAt.toISOString(), policyVersion: event.policyVersion, taskId: event.taskLog?.taskId ?? null })),
      },
      leaderboard,
      badges: {
        placementCount: earnedBadges.filter((earned) => earned.badge.kind === "WEEKLY_PLACEMENT").length,
        placement,
        achievements: earnedBadges.filter((earned) => earned.badge.kind === "ACHIEVEMENT").map((earned) => ({ id: earned.badge.id, code: earned.badge.code, name: earned.badge.name, description: earned.badge.description, unlocked: true, earnedAt: earned.earnedAt.toISOString() })),
      },
      hallOfFame: {
        year: now.getUTCFullYear(),
        entries: hallRows.map((entry) => ({ rank: entry.rank, userId: entry.userId, username: entry.user.profile?.username ?? "Unavailable", name: entry.user.profile?.name ?? "Unavailable", badgeCount: entry.badgeCount, rankOneCount: entry.rankOneCount, isCurrentUser: entry.userId === userId })),
      },
      currentRank,
    };
  }

  async finalizeWeekly(weekInput: string, actorId: string | null, requestId: string, reason: string): Promise<{ weekStart: string; ranked: number; badges: number }> {
    const weekStart = utcDate(weekInput);
    if (Number.isNaN(weekStart.getTime()) || addDays(weekStart, 7) > new Date()) throw new BadRequestException("Only a completed UTC Monday-Sunday week can be finalized.");
    return this.prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`weekly:${weekInput}`}))`;
      const markerKey = `weekly_finalization:${weekInput}`;
      const marker = await tx.appSetting.findUnique({ where: { key: markerKey } });
      if (marker) {
        const ranked = await tx.weeklyLeaderboard.count({ where: { weekStart, rank: { not: null } } });
        return { weekStart: weekInput, ranked, badges: 0 };
      }
      const rows = await tx.weeklyLeaderboard.findMany({ where: { weekStart }, orderBy: { userId: "asc" } });
      if (rows.length > 0 && rows.every((row) => row.finalizedAt !== null)) {
        return { weekStart: weekInput, ranked: rows.filter((row) => row.rank !== null).length, badges: 0 };
      }
      const rankedRows = rows.map((row) => ({ ...row, numericScore: numberValue(row.score) })).sort((left, right) => compareLeaderboard(
        { score: left.numericScore, completedCount: left.completedCount, focusMinutes: left.focusMinutes, userId: left.userId },
        { score: right.numericScore, completedCount: right.completedCount, focusMinutes: right.focusMinutes, userId: right.userId },
      ));
      const now = new Date();
      let badgeCount = 0;
      for (const [index, row] of rankedRows.entries()) {
        const qualifies = row.numericScore > 0;
        const rank = qualifies ? index + 1 : null;
        await tx.weeklyLeaderboard.update({ where: { id: row.id }, data: { rank, finalizedAt: now } });
        if (!qualifies || index >= 10) continue;
        const badge = await tx.badge.findUnique({ where: { code: `WEEKLY_RANK_${rank}` } });
        if (!badge) throw new Error(`Missing reference badge WEEKLY_RANK_${rank}.`);
        const awardKey = `weekly:${weekInput}:${row.userId}`;
        let award = await tx.userBadge.findUnique({ where: { awardKey } });
        if (!award) {
          award = await tx.userBadge.create({ data: { userId: row.userId, badgeId: badge.id, earnedAt: now, weekStart, awardKey } });
          badgeCount += 1;
        }
        await tx.notification.createMany({
          data: [
            { userId: row.userId, type: "RANK_FINALIZED", title: `Weekly rank #${rank} finalized`, body: "The weekly rank is now archived; permanent honesty and weekly counters remain separate.", href: "/app/league", eventKey: `rank-finalized:${weekInput}:${row.userId}` },
            { userId: row.userId, type: "BADGE_AWARD", title: `${badge.name} badge earned`, body: `Your official weekly placement #${rank} badge has been recorded once.`, href: "/app/badges", eventKey: `badge-award:${award.id}` },
          ],
          skipDuplicates: true,
        });
      }
      const ranked = rankedRows.filter((row) => row.numericScore > 0).length;
      await tx.appSetting.create({ data: { key: markerKey, value: { finalizedAt: now.toISOString(), ranked, badges: badgeCount }, updatedById: actorId } });
      await tx.adminLog.create({ data: { actorId, action: "WEEKLY_FINALIZED", entityType: "WEEK", requestId, details: { weekStart: weekInput, reason, rows: rows.length } } });
      return { weekStart: weekInput, ranked, badges: badgeCount };
    }, { ...serializable, timeout: 60_000, maxWait: 10_000 });
  }

  async finalizeAnnual(year: number, actorId: string | null, requestId: string, reason: string): Promise<{ year: number; winners: number }> {
    if (!Number.isInteger(year) || year >= new Date().getUTCFullYear() || year < 2000) throw new BadRequestException("Only a completed calendar year from 2000 onward can be finalized.");
    return this.prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`annual:${year}`}))`;
      const markerKey = `annual_finalization:${year}`;
      const marker = await tx.appSetting.findUnique({ where: { key: markerKey } });
      if (marker) return { year, winners: Number(objectValue(marker.value).winners ?? 0) };
      const existing = await tx.yearlyHallOfFame.count({ where: { year } });
      if (existing > 0) return { year, winners: existing };
      const start = new Date(Date.UTC(year, 0, 1));
      const end = new Date(Date.UTC(year + 1, 0, 1));
      const query = Prisma.sql`
        SELECT ub.user_id, COUNT(*)::bigint AS badge_count,
          COUNT(*) FILTER (WHERE b.placement_rank = 1)::bigint AS rank_one_count
        FROM user_badges ub
        INNER JOIN badges b ON b.id = ub.badge_id
        WHERE b.kind = 'WEEKLY_PLACEMENT' AND ub.week_start >= ${start} AND ub.week_start < ${end}
        GROUP BY ub.user_id
        ORDER BY badge_count DESC, rank_one_count DESC, ub.user_id ASC
        LIMIT 10`;
      const winners = await tx.$queryRaw(query) as Array<{ user_id: string; badge_count: bigint; rank_one_count: bigint }>;
      const now = new Date();
      for (const [index, winner] of winners.entries()) {
        await tx.yearlyHallOfFame.create({ data: { userId: winner.user_id, year, rank: index + 1, badgeCount: Number(winner.badge_count), rankOneCount: Number(winner.rank_one_count), finalizedAt: now } });
      }
      await tx.appSetting.create({ data: { key: markerKey, value: { finalizedAt: now.toISOString(), winners: winners.length }, updatedById: actorId } });
      await tx.adminLog.create({ data: { actorId, action: "ANNUAL_FINALIZED", entityType: "YEAR", requestId, details: { year, reason, winners: winners.length } } });
      return { year, winners: winners.length };
    }, { ...serializable, timeout: 60_000, maxWait: 10_000 });
  }
}
