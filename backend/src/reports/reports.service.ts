import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import type { CreateReportDto } from "../account/account.dto.js";
import { PrismaService } from "../database/prisma.service.js";

@Injectable()
export class ReportsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(userId: string, input: CreateReportDto, requestId: string) {
    const targets = ["targetUserId", "postId", "taskId", "honestyLogId", "paymentId"] as const;
    if (targets.filter((key) => input[key] !== undefined).length !== 1) {
      throw new BadRequestException("Exactly one report target is required.");
    }
    if (input.targetUserId) {
      const target = await this.prisma.user.findFirst({ where: { id: input.targetUserId, status: "ACTIVE" } });
      if (!target) throw new NotFoundException("Report target not found.");
    }
    if (input.postId) {
      const target = await this.prisma.post.findFirst({ where: { id: input.postId, status: "PUBLISHED" } });
      if (!target) throw new NotFoundException("Report target not found.");
    }
    if (input.taskId) {
      const target = await this.prisma.task.findFirst({ where: { id: input.taskId, userId } });
      if (!target) throw new NotFoundException("Only your own mission can be submitted for outcome review.");
    }
    if (input.honestyLogId) {
      const target = await this.prisma.honestyLog.findFirst({ where: { id: input.honestyLogId, userId } });
      if (!target) throw new NotFoundException("Only your own honesty event can be appealed.");
    }
    if (input.paymentId) {
      const target = await this.prisma.payment.findFirst({ where: { id: input.paymentId, userId } });
      if (!target) throw new NotFoundException("Only your own payment record can be reviewed.");
    }
    return this.prisma.$transaction(async (tx) => {
      const report = await tx.report.create({
        data: {
          reporterId: userId,
          targetUserId: input.targetUserId,
          postId: input.postId,
          taskId: input.taskId,
          honestyLogId: input.honestyLogId,
          paymentId: input.paymentId,
          reason: `${input.kind.toUpperCase()}: ${input.reason.trim()}`,
        },
      });
      await tx.adminLog.create({
        data: { actorId: userId, action: "REPORT_CREATED", entityType: "REPORT", entityId: report.id, requestId, details: { kind: input.kind } },
      });
      return report;
    });
  }
}
