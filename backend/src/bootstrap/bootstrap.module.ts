import { Module } from "@nestjs/common";
import { ChallengesModule } from "../challenges/challenges.module.js";
import { FocusModule } from "../focus/focus.module.js";
import { MissionsModule } from "../missions/missions.module.js";
import { NotificationsModule } from "../notifications/notifications.module.js";
import { ReputationModule } from "../reputation/reputation.module.js";
import { SettingsModule } from "../settings/settings.module.js";
import { SocialModule } from "../social/social.module.js";
import { BootstrapController } from "./bootstrap.controller.js";
import { BootstrapService } from "./bootstrap.service.js";

@Module({
  imports: [MissionsModule, FocusModule, SocialModule, ChallengesModule, NotificationsModule, SettingsModule, ReputationModule],
  controllers: [BootstrapController],
  providers: [BootstrapService],
})
export class BootstrapModule {}
