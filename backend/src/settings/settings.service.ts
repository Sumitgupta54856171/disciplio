import { BadRequestException, Injectable } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { isValidTimeZone } from "../common/date.util.js";
import { objectValue, toSettings } from "../common/presenters.js";
import type { Settings } from "../common/types.js";
import { PrismaService } from "../database/prisma.service.js";
import type { UpdateSettingsDto } from "./settings.dto.js";

@Injectable()
export class SettingsService {
  constructor(private readonly prisma: PrismaService) {}

  async get(userId: string): Promise<Settings> {
    return toSettings(await this.prisma.userSettings.findUniqueOrThrow({ where: { userId } }));
  }

  async update(userId: string, input: UpdateSettingsDto, requestId: string): Promise<Settings> {
    if (input.timezone !== undefined && !isValidTimeZone(input.timezone)) throw new BadRequestException("Invalid IANA timezone.");
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.userSettings.findUniqueOrThrow({ where: { userId } });
      const notifications = objectValue(existing.notificationPrefs);
      const privacy = objectValue(existing.privacyPrefs);
      for (const key of ["emailReminders", "deadlineReminders", "weeklyDigest"] as const) {
        if (input[key] !== undefined) notifications[key] = input[key];
      }
      for (const key of ["publicProfile", "showStats", "aiConsent"] as const) {
        if (input[key] !== undefined) privacy[key] = input[key];
      }
      const consentChanged = input.financialConsent !== undefined && input.financialConsent !== existing.financialConsent;
      let consentVersion = existing.consentVersion;
      if (consentChanged && input.financialConsent) {
        const policy = await tx.appSetting.findUnique({ where: { key: "financial_consent_policy" } });
        consentVersion = typeof objectValue(policy?.value).version === "string" ? objectValue(policy?.value).version as string : "consent-v1";
      }
      const now = new Date();
      const updated = await tx.userSettings.update({
        where: { userId },
        data: {
          theme: input.theme === undefined ? undefined : input.theme === "dark" ? "DARK" : "LIGHT",
          language: input.language,
          timezone: input.timezone,
          notificationPrefs: notifications as Prisma.InputJsonValue,
          privacyPrefs: privacy as Prisma.InputJsonValue,
          financialConsent: input.financialConsent,
          penaltyConsentAt: consentChanged && input.financialConsent ? now : undefined,
          consentRevokedAt: consentChanged ? (input.financialConsent ? null : now) : undefined,
          consentVersion,
        },
      });
      if (input.timezone) await tx.userProfile.update({ where: { userId }, data: { timezone: input.timezone } });
      if (consentChanged) {
        await tx.adminLog.create({
          data: {
            actorId: userId,
            action: "FINANCIAL_CONSENT_CHANGED",
            entityType: "USER_SETTINGS",
            entityId: existing.id,
            requestId,
            details: { previous: existing.financialConsent, current: input.financialConsent, consentVersion, recordedAt: now.toISOString() },
          },
        });
      }
      return toSettings(updated);
    });
  }
}
