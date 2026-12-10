import { Module } from "@nestjs/common";
import { MissionsModule } from "../missions/missions.module.js";
import { SettingsModule } from "../settings/settings.module.js";
import { AccountController, BillingController } from "./account.controller.js";
import { AccountService } from "./account.service.js";

@Module({ imports: [SettingsModule, MissionsModule], controllers: [AccountController, BillingController], providers: [AccountService], exports: [AccountService] })
export class AccountModule {}
