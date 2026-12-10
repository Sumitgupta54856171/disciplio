import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { isValidTimeZone } from "../common/date.util.js";
import { accountInclude, toProfile } from "../common/presenters.js";
import type { Profile } from "../common/types.js";
import { PrismaService } from "../database/prisma.service.js";
import type { DeletionRequestDto, UpdateProfileDto } from "./account.dto.js";

@Injectable()
export class AccountService {
  constructor(private readonly prisma: PrismaService) {}

  async updateProfile(userId: string, input: UpdateProfileDto): Promise<Profile> {
    if (input.timezone && !isValidTimeZone(input.timezone)) throw new BadRequestException("timezone must be a valid IANA identifier.");
    try {
      const account = await this.prisma.$transaction(async (tx) => {
        if (input.timezone) await tx.userSettings.update({ where: { userId }, data: { timezone: input.timezone } });
        return tx.user.update({
          where: { id: userId },
          data: {
            profile: {
              update: {
                name: input.name?.trim(),
                username: input.username,
                bio: input.bio,
                country: input.country,
                avatarKey: input.avatarKey,
                timezone: input.timezone,
              },
            },
          },
          include: accountInclude,
        });
      });
      return toProfile(account);
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
        throw new BadRequestException("The requested username is already in use.");
      }
      throw error;
    }
  }

  async export(userId: string) {
    const account = await this.prisma.user.findUnique({
      where: { id: userId },
      include: {
        profile: true,
        socialLinks: true,
        settings: true,
        tasks: { include: { category: true, logs: true } },
        honestyEvents: { orderBy: { createdAt: "asc" } },
        streak: true,
        weeklyRows: true,
        hallOfFameRows: true,
        earnedBadges: { include: { badge: true } },
        xpEvents: true,
        focusSessions: true,
        posts: { include: { comments: true, likes: true } },
        comments: true,
        likes: true,
        following: true,
        followers: true,
        challengeMembership: { include: { challenge: true } },
        notifications: true,
        subscriptions: true,
        payments: true,
        aiReports: true,
        reportsFiled: true,
        adminActions: true,
      },
    });
    if (!account) throw new NotFoundException("Account not found.");
    const { passwordHash: _passwordHash, providerSubject: _providerSubject, settings, ...safeAccount } = account;
    const safeSettings = settings ? (() => {
      const { stripeCustomerId: _stripeCustomerId, ...value } = settings;
      return value;
    })() : null;
    const payload = { exportedAt: new Date().toISOString(), ...safeAccount, settings: safeSettings };
    return JSON.parse(JSON.stringify(payload, (_key, value: unknown) => typeof value === "bigint" ? value.toString() : value)) as unknown;
  }

  async deletionRequest(userId: string, input: DeletionRequestDto, requestId: string) {
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.report.findFirst({ where: { reporterId: userId, targetUserId: userId, status: { in: ["OPEN", "UNDER_REVIEW"] }, reason: { startsWith: "DELETION_REQUEST:" } } });
      if (existing) return { requested: true, reportId: existing.id, status: existing.status };
      const report = await tx.report.create({
        data: {
          reporterId: userId,
          targetUserId: userId,
          reason: `DELETION_REQUEST: ${input.reason?.trim() || "The user requested account deletion and retention review."}`,
        },
      });
      await tx.adminLog.create({
        data: {
          actorId: userId,
          action: "ACCOUNT_DELETION_REQUESTED",
          entityType: "USER",
          entityId: userId,
          requestId,
          details: { reportId: report.id },
        },
      });
      return { requested: true, reportId: report.id, status: report.status };
    });
  }

  async billing(userId: string) {
    const [settings, payments, subscriptions, killSwitch] = await Promise.all([
      this.prisma.userSettings.findUniqueOrThrow({ where: { userId } }),
      this.prisma.payment.findMany({ where: { userId }, orderBy: { createdAt: "desc" } }),
      this.prisma.subscription.findMany({ where: { userId }, orderBy: { createdAt: "desc" } }),
      this.prisma.appSetting.findUnique({ where: { key: "penalty_kill_switch" } }),
    ]);
    const flag = killSwitch?.value && typeof killSwitch.value === "object" && !Array.isArray(killSwitch.value)
      ? killSwitch.value as Record<string, unknown>
      : {};
    return {
      financialConsent: settings.financialConsent,
      consentVersion: settings.consentVersion,
      penaltyConsentAt: settings.penaltyConsentAt,
      consentRevokedAt: settings.consentRevokedAt,
      penaltyCandidatesEnabled: flag.enabled === true,
      chargingEnabled: false,
      featureDisabled: {
        charging: true,
        subscriptions: true,
        reason: "Payment charging and subscription checkout are unavailable; no payment attempt is simulated.",
      },
      payments,
      subscriptions,
    };
  }
}
