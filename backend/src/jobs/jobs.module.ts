import { Module } from "@nestjs/common";
import { MissionsModule } from "../missions/missions.module.js";
import { ReputationModule } from "../reputation/reputation.module.js";
import { JobsService } from "./jobs.service.js";

@Module({ imports: [MissionsModule, ReputationModule], providers: [JobsService], exports: [JobsService] })
export class JobsModule {}
