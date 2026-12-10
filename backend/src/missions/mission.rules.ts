import type { MissionOutcome } from "../common/types.js";

export function isStructurallyRanked(source: string, plannedMinutes: number): boolean {
  return (source === "PLATFORM" || source === "AI") && plannedMinutes > 60;
}

export function nextRankedSlot(usedSlots: readonly number[]): number | null {
  const used = new Set(usedSlots);
  return [1, 2, 3, 4, 5].find((slot) => !used.has(slot)) ?? null;
}

export function outcomeHonestyDelta(outcome: MissionOutcome): number {
  return outcome === "COMPLETED" ? 1 : 2;
}

export function outcomeXpDelta(outcome: MissionOutcome): number {
  return outcome === "COMPLETED" ? 10 : 5;
}

export function nextStreak(
  currentDays: number,
  longestDays: number,
  lastEligibleDate: string | null,
  completedLocalDate: string,
): { currentDays: number; longestDays: number; lastEligibleDate: string } {
  if (lastEligibleDate === completedLocalDate) {
    return { currentDays, longestDays, lastEligibleDate: completedLocalDate };
  }
  const previous = new Date(`${completedLocalDate}T00:00:00.000Z`);
  previous.setUTCDate(previous.getUTCDate() - 1);
  const consecutive = lastEligibleDate === previous.toISOString().slice(0, 10);
  const current = consecutive ? currentDays + 1 : 1;
  return {
    currentDays: current,
    longestDays: Math.max(longestDays, current),
    lastEligibleDate: completedLocalDate,
  };
}

export function consistencyPercentage(completed: number, resolved: number): number | null {
  return resolved === 0 ? null : Math.round((completed / resolved) * 1000) / 10;
}

export function compareLeaderboard(
  left: { score: number; completedCount: number; focusMinutes: number; userId: string },
  right: { score: number; completedCount: number; focusMinutes: number; userId: string },
): number {
  return right.score - left.score ||
    right.completedCount - left.completedCount ||
    right.focusMinutes - left.focusMinutes ||
    left.userId.localeCompare(right.userId);
}
