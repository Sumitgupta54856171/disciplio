import { Module } from "@nestjs/common";
import { AccountModule } from "./account/account.module.js";
import { AdminModule } from "./admin/admin.module.js";
import { AuthModule } from "./auth/auth.module.js";
import { BootstrapModule } from "./bootstrap/bootstrap.module.js";
import { ChallengesModule } from "./challenges/challenges.module.js";
import { CoachModule } from "./coach/coach.module.js";
import { ConfigModule } from "./config/config.module.js";
import { DatabaseModule } from "./database/database.module.js";
import { FocusModule } from "./focus/focus.module.js";
import { HealthModule } from "./health/health.module.js";
import { JobsModule } from "./jobs/jobs.module.js";
import { MissionsModule } from "./missions/missions.module.js";
import { NotificationsModule } from "./notifications/notifications.module.js";
import { RedisModule } from "./redis/redis.module.js";
import { ReportsModule } from "./reports/reports.module.js";
import { ReputationModule } from "./reputation/reputation.module.js";
import { SettingsModule } from "./settings/settings.module.js";
import { SocialModule } from "./social/social.module.js";

@Module({
  imports: [
    ConfigModule,
    DatabaseModule,
    RedisModule,
    AuthModule,
    HealthModule,
    MissionsModule,
    FocusModule,
    SocialModule,
    ChallengesModule,
    NotificationsModule,
    SettingsModule,
    ReputationModule,
    BootstrapModule,
    AccountModule,
    ReportsModule,
    CoachModule,
    AdminModule,
    JobsModule,
  ],
})
export class AppModule {}
