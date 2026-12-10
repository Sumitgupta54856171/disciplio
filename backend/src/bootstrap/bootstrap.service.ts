import { Injectable } from "@nestjs/common";
import { accountInclude, toProfile } from "../common/presenters.js";
import type { Bootstrap } from "../common/types.js";
import { ChallengesService } from "../challenges/challenges.service.js";
import { PrismaService } from "../database/prisma.service.js";
import { FocusService } from "../focus/focus.service.js";
import { MissionsService } from "../missions/missions.service.js";
import { NotificationsService } from "../notifications/notifications.service.js";
import { ReputationService } from "../reputation/reputation.service.js";
import { SettingsService } from "../settings/settings.service.js";
import { SocialService } from "../social/social.service.js";

@Injectable()
export class BootstrapService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly missions: MissionsService,
    private readonly focus: FocusService,
    private readonly social: SocialService,
    private readonly challenges: ChallengesService,
    private readonly notifications: NotificationsService,
    private readonly settings: SettingsService,
    private readonly reputation: ReputationService,
  ) {}

  async getBootstrap(userId: string): Promise<Bootstrap> {
    const [account, missions, focusSessions, posts, challenges, notifications, settings, reputation] = await Promise.all([
      this.prisma.user.findUniqueOrThrow({ where: { id: userId }, include: accountInclude }),
      this.missions.list(userId),
      this.focus.list(userId),
      this.social.list(userId),
      this.challenges.list(userId),
      this.notifications.list(userId),
      this.settings.get(userId),
      this.reputation.snapshot(userId),
    ]);
    return {
      profile: toProfile(account, reputation.currentRank),
      stats: reputation.stats,
      missions,
      honesty: reputation.honesty,
      leaderboard: reputation.leaderboard,
      badges: reputation.badges,
      hallOfFame: reputation.hallOfFame,
      focusSessions,
      posts,
      challenges,
      notifications,
      settings,
    };
  }
}
