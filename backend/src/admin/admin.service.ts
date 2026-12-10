import { BadRequestException, ConflictException, Injectable, NotFoundException } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { SessionService } from "../auth/session.service.js";
import { parseScoringPolicy } from "../common/policy.util.js";
import { createPenaltyCandidateIfNeeded } from "../common/accountability.util.js";
import { lockUser } from "../common/database.util.js";
import { PrismaService } from "../database/prisma.service.js";
import { ReputationService } from "../reputation/reputation.service.js";
import type { FeatureFlagDto, PaymentReviewDto, PostModerationDto, RestoreMissionDto, ReviewReportDto, ReverseHonestyDto, UserStatusDto } from "./admin.dto.js";

@Injectable()
export class AdminService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly reputation: ReputationService,
    private readonly sessions: SessionService,
  ) {}

  async overview() {
    const [users, reports, appeals, audit, featureFlags, openReports, pendingPayments] = await Promise.all([
      this.prisma.user.findMany({ include: { profile: true }, orderBy: { createdAt: "desc" }, take: 200 }),
      this.prisma.report.findMany({ orderBy: { createdAt: "desc" }, take: 200 }),
      this.prisma.report.findMany({ where: { reason: { startsWith: "APPEAL:" } }, orderBy: { createdAt: "desc" }, take: 200 }),
      this.prisma.adminLog.findMany({ orderBy: { createdAt: "desc" }, take: 200 }),
      this.prisma.appSetting.findMany({ orderBy: { key: "asc" } }),
      this.prisma.report.count({ where: { status: { in: ["OPEN", "UNDER_REVIEW"] } } }),
      this.prisma.payment.count({ where: { status: "PENDING_REVIEW" } }),
    ]);
    return {
      users: users.map((user) => ({ id: user.id, email: user.email, role: user.role, status: user.status, verifiedAt: user.verifiedAt, createdAt: user.createdAt, profile: user.profile ? { ...user.profile, xp: Number(user.profile.xp) } : null })),
      reports,
      appeals,
      audit,
      featureFlags,
      pendingReviewCount: openReports + pendingPayments,
    };
  }

  async reviewReport(adminId: string, id: string, input: ReviewReportDto, requestId: string) {
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.report.findUnique({ where: { id } });
      if (!existing) throw new NotFoundException("Report not found.");
      const report = await tx.report.update({ where: { id }, data: { status: input.status, reviewerId: adminId, resolution: input.resolution?.trim() || input.reason.trim() } });
      await tx.adminLog.create({ data: { actorId: adminId, action: "REPORT_REVIEWED", entityType: "REPORT", entityId: id, requestId, details: { reason: input.reason, previousStatus: existing.status, status: input.status } } });
      await tx.notification.create({ data: { userId: report.reporterId, type: "REVIEW", title: "Your report was reviewed", body: report.resolution ?? "The report status was updated by an administrator.", href: "/app/notifications", eventKey: `report-review:${id}:${requestId}` } });
      return report;
    });
  }

  async restoreMission(adminId: string, id: string, input: RestoreMissionDto, requestId: string) {
    const dueAt = new Date(input.dueAt);
    if (dueAt.getTime() <= Date.now()) throw new BadRequestException("A restored mission requires a future reviewed deadline.");
    return this.prisma.$transaction(async (tx) => {
      const task = await tx.task.findUnique({ where: { id }, include: { category: true } });
      if (!task) throw new NotFoundException("Mission not found.");
      if (task.status !== "MISSED") throw new ConflictException("Only a MISSED mission can be restored for reviewed outcome reporting.");
      await tx.taskLog.create({ data: { taskId: id, actorId: adminId, event: "STATUS_CORRECTED", fromStatus: "MISSED", toStatus: "ACCEPTED", idempotencyKey: `admin-restore:${id}:${requestId}`, note: input.reason, metadata: { reviewed: true, dueAt: dueAt.toISOString() } } });
      const updated = await tx.task.update({ where: { id }, data: { status: "ACCEPTED", dueAt, finishedAt: null }, include: { category: true } });
      await tx.adminLog.create({ data: { actorId: adminId, action: "MISSION_OUTCOME_REVIEW_RESTORED", entityType: "TASK", entityId: id, requestId, details: { reason: input.reason, dueAt } } });
      return updated;
    });
  }

  async reverseHonesty(adminId: string, id: string, input: ReverseHonestyDto, requestId: string) {
    return this.prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT id FROM honesty_logs WHERE id = ${id}::uuid FOR UPDATE`;
      const original = await tx.honestyLog.findUnique({ where: { id }, include: { reversals: true } });
      if (!original) throw new NotFoundException("Honesty event not found.");
      if (original.reversals.length > 0) throw new ConflictException("This honesty event already has a compensating reversal.");
      await lockUser(tx, original.userId);
      const profile = await tx.userProfile.findUniqueOrThrow({ where: { userId: original.userId } });
      const balanceAfter = profile.honestyScore - original.delta;
      const reversal = await tx.honestyLog.create({
        data: {
          userId: original.userId,
          taskLogId: original.taskLogId,
          delta: -original.delta,
          balanceAfter,
          reason: "REVERSAL",
          eventKey: `reversal:${original.id}`,
          actorId: adminId,
          policyVersion: original.policyVersion,
          reversalOfId: original.id,
        },
      });
      await tx.userProfile.update({ where: { userId: original.userId }, data: { honestyScore: balanceAfter } });
      await createPenaltyCandidateIfNeeded(tx, original.userId, profile.honestyScore, balanceAfter, reversal.id);
      await tx.adminLog.create({ data: { actorId: adminId, action: "HONESTY_COMPENSATING_REVERSAL", entityType: "HONESTY_LOG", entityId: original.id, requestId, details: { reason: input.reason, reversalId: reversal.id, delta: -original.delta } } });
      return reversal;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  }

  async updateFeatureFlag(adminId: string, key: string, input: FeatureFlagDto, requestId: string) {
    const allowed = ["penalty_kill_switch", "features", "scoring_policy", "scheduler", "financial_consent_policy"];
    if (!allowed.includes(key)) throw new BadRequestException("This application setting cannot be changed through the feature-flag endpoint.");
    if (key === "penalty_kill_switch" && typeof input.value.enabled !== "boolean") throw new BadRequestException("penalty_kill_switch requires a boolean enabled value.");
    if (key === "scoring_policy") {
      try {
        parseScoringPolicy(input.value);
      } catch {
        throw new BadRequestException("scoring_policy contains an invalid or out-of-range value.");
      }
    }
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.appSetting.findUnique({ where: { key } });
      const setting = await tx.appSetting.upsert({
        where: { key },
        create: { key, value: input.value as Prisma.InputJsonValue, updatedById: adminId },
        update: { value: input.value as Prisma.InputJsonValue, updatedById: adminId, version: { increment: 1 } },
      });
      await tx.adminLog.create({ data: { actorId: adminId, action: "FEATURE_FLAG_UPDATED", entityType: "APP_SETTING", entityId: setting.id, requestId, details: { key, reason: input.reason, previousVersion: existing?.version ?? null, version: setting.version, value: input.value } as Prisma.InputJsonValue } });
      return setting;
    });
  }

  async setUserStatus(adminId: string, userId: string, input: UserStatusDto, requestId: string) {
    if (adminId === userId && input.status !== "ACTIVE") throw new BadRequestException("Administrators cannot suspend their own active session through this endpoint.");
    const user = await this.prisma.$transaction(async (tx) => {
      const existing = await tx.user.findUnique({ where: { id: userId } });
      if (!existing) throw new NotFoundException("User not found.");
      const updated = await tx.user.update({ where: { id: userId }, data: { status: input.status } });
      await tx.adminLog.create({ data: { actorId: adminId, action: "USER_STATUS_CHANGED", entityType: "USER", entityId: userId, requestId, details: { reason: input.reason, previous: existing.status, status: input.status } } });
      return updated;
    });
    if (input.status === "SUSPENDED") await this.sessions.revokeAll(userId);
    return { id: user.id, status: user.status };
  }

  async moderatePost(adminId: string, postId: string, input: PostModerationDto, requestId: string) {
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.post.findUnique({ where: { id: postId } });
      if (!existing || existing.status === "DELETED") throw new NotFoundException("Moderatable post not found.");
      const post = await tx.post.update({ where: { id: postId }, data: { status: input.status } });
      await tx.adminLog.create({ data: { actorId: adminId, action: "POST_MODERATED", entityType: "POST", entityId: postId, requestId, details: { reason: input.reason, previous: existing.status, status: input.status } } });
      return { id: post.id, status: post.status };
    });
  }

  async reviewPayment(adminId: string, paymentId: string, input: PaymentReviewDto, requestId: string) {
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.payment.findUnique({ where: { id: paymentId } });
      if (!existing) throw new NotFoundException("Payment record not found.");
      if (existing.status !== "PENDING_REVIEW") throw new ConflictException("Only a pending-review candidate can be dispositioned; no provider charge state can be edited here.");
      const payment = await tx.payment.update({ where: { id: paymentId }, data: { status: input.status } });
      await tx.adminLog.create({ data: { actorId: adminId, action: "PAYMENT_CANDIDATE_REVIEWED", entityType: "PAYMENT", entityId: paymentId, requestId, details: { reason: input.reason, previous: existing.status, status: input.status } } });
      await tx.notification.create({ data: { userId: payment.userId, type: "BILLING", title: "Accountability review updated", body: input.status === "CANCELED" ? "The pending accountability candidate was canceled. No charge was attempted." : "The accountability candidate remains pending review. No charge was attempted.", href: "/app/billing", eventKey: `payment-review:${paymentId}:${requestId}` } });
      return payment;
    });
  }

  finalizeWeekly(adminId: string, weekStart: string, reason: string, requestId: string) {
    return this.reputation.finalizeWeekly(weekStart, adminId, requestId, reason);
  }

  finalizeAnnual(adminId: string, year: number, reason: string, requestId: string) {
    return this.reputation.finalizeAnnual(year, adminId, requestId, reason);
  }
}
