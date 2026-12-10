import { describe, expect, it } from "vitest";
import { boundedActiveSeconds, dailyFocusBonus, focusModeForMinutes } from "./focus.rules.js";

describe("focus rules", () => {
  it("maps presets and custom durations", () => {
    expect(focusModeForMinutes(25)).toBe("POMODORO");
    expect(focusModeForMinutes(50)).toBe("DEEP");
    expect(focusModeForMinutes(90)).toBe("DEEP");
    expect(focusModeForMinutes(15)).toBe("CUSTOM");
  });

  it("excludes pause time and never exceeds the planned duration", () => {
    const start = new Date("2026-01-01T00:00:00Z");
    expect(boundedActiveSeconds({ status: "ACTIVE", activeSeconds: 10, plannedMinutes: 25, segmentStartedAt: start }, new Date(start.getTime() + 20_000))).toBe(30);
    expect(boundedActiveSeconds({ status: "PAUSED", activeSeconds: 30, plannedMinutes: 25, segmentStartedAt: null }, new Date(start.getTime() + 60_000))).toBe(30);
    expect(boundedActiveSeconds({ status: "ACTIVE", activeSeconds: 0, plannedMinutes: 5, segmentStartedAt: start }, new Date(start.getTime() + 999_000))).toBe(300);
  });

  it("caps self-reported focus score at five hours per day", () => {
    expect(dailyFocusBonus(3 * 3600)).toBe(90);
    expect(dailyFocusBonus(10 * 3600)).toBe(150);
  });
});
