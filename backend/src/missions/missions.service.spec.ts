import { describe, expect, it } from "vitest";
import {
  compareLeaderboard,
  consistencyPercentage,
  isStructurallyRanked,
  nextRankedSlot,
  nextStreak,
  outcomeHonestyDelta,
} from "./mission.rules.js";

describe("mission business rules", () => {
  it("requires strictly more than 60 minutes and a platform/AI source", () => {
    expect(isStructurallyRanked("PLATFORM", 60)).toBe(false);
    expect(isStructurallyRanked("PLATFORM", 61)).toBe(true);
    expect(isStructurallyRanked("AI", 90)).toBe(true);
    expect(isStructurallyRanked("PERSONAL", 120)).toBe(false);
  });

  it("allocates no sixth slot", () => {
    expect(nextRankedSlot([1, 2, 4])).toBe(3);
    expect(nextRankedSlot([1, 2, 3, 4, 5])).toBeNull();
  });

  it("uses provisional completion/failure deltas without completion equivalence", () => {
    expect(outcomeHonestyDelta("COMPLETED")).toBe(1);
    expect(outcomeHonestyDelta("FAILED")).toBe(2);
  });

  it("keeps same-day streak awards idempotent", () => {
    expect(nextStreak(4, 8, "2026-12-06", "2026-12-07")).toEqual({ currentDays: 5, longestDays: 8, lastEligibleDate: "2026-12-07" });
    expect(nextStreak(5, 8, "2026-12-07", "2026-12-07").currentDays).toBe(5);
    expect(nextStreak(5, 8, "2026-12-01", "2026-12-07").currentDays).toBe(1);
  });

  it("uses honest empty consistency and stable ranking ties", () => {
    expect(consistencyPercentage(0, 0)).toBeNull();
    expect(consistencyPercentage(1, 2)).toBe(50);
    expect(compareLeaderboard({ score: 0, completedCount: 0, focusMinutes: 0, userId: "a" }, { score: 0, completedCount: 0, focusMinutes: 0, userId: "b" })).toBeLessThan(0);
  });
});
