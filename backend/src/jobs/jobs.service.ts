import { Injectable } from "@nestjs/common";
import { addDays, startOfWeekUtc } from "../common/date.util.js";
import { MissionsService } from "../missions/missions.service.js";
import { ReputationService } from "../reputation/reputation.service.js";

@Injectable()
export class JobsService {
  constructor(
    private readonly missions: MissionsService,
    private readonly reputation: ReputationService,
  ) {}

  deadlineSweep() {
    return this.missions.sweepDeadlines();
  }

  finalizePreviousWeek() {
    const currentWeek = startOfWeekUtc(new Date());
    if (new Date().getTime() < currentWeek.getTime() + 24 * 3_600_000) {
      return Promise.resolve({ skipped: true, reason: "The 24-hour weekly review grace period is still active." });
    }
    const weekStart = addDays(currentWeek, -7).toISOString().slice(0, 10);
    return this.reputation.finalizeWeekly(weekStart, null, `worker:weekly:${weekStart}`, "Scheduled post-week finalization after the 24-hour review grace period.");
  }

  finalizePreviousYear() {
    const now = new Date();
    const year = now.getUTCFullYear() - 1;
    if (now.getTime() < Date.UTC(year + 1, 0, 7)) {
      return Promise.resolve({ skipped: true, reason: "The annual review grace period is still active." });
    }
    return this.reputation.finalizeAnnual(year, null, `worker:annual:${year}`, "Scheduled annual Hall of Fame finalization after the review grace period.");
  }
}
