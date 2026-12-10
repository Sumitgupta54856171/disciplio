import type { Bootstrap, Mission } from "@/lib/types";

export type AnalyticsPeriod = "daily" | "weekly" | "monthly";
export interface AnalyticsBucket {
  key: string;
  label: string;
  start: Date;
  end: Date;
  focusMinutes: number;
  completed: number;
  failed: number;
  missed: number;
}
export interface AnalyticsDataset {
  buckets: AnalyticsBucket[];
  completed: number;
  failed: number;
  missed: number;
  focusMinutes: number;
  hasFocusHistory: boolean;
  hasOutcomeHistory: boolean;
  summary: string;
}

function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}
function addDays(date: Date, days: number): Date {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
}
function missionDate(mission: Mission): Date {
  if (mission.localDate) {
    const [year, month, day] = mission.localDate.split("-").map(Number);
    if (year && month && day) return new Date(year, month - 1, day);
  }
  return new Date(mission.dueAt);
}

function bucketsFor(period: AnalyticsPeriod, now: Date): AnalyticsBucket[] {
  const empty = (key: string, label: string, start: Date, end: Date): AnalyticsBucket => ({ key, label, start, end, focusMinutes: 0, completed: 0, failed: 0, missed: 0 });
  if (period === "daily") {
    const start = startOfDay(now);
    return Array.from({ length: 6 }, (_, index) => {
      const bucketStart = new Date(start);
      bucketStart.setHours(index * 4);
      const bucketEnd = new Date(start);
      bucketEnd.setHours((index + 1) * 4);
      return empty(`${index}`, `${String(index * 4).padStart(2, "0")}–${String((index + 1) * 4).padStart(2, "0")}`, bucketStart, bucketEnd);
    });
  }
  if (period === "weekly") {
    const today = startOfDay(now);
    const start = addDays(today, -((today.getDay() + 6) % 7));
    return Array.from({ length: 7 }, (_, index) => {
      const bucketStart = addDays(start, index);
      return empty(bucketStart.toISOString(), new Intl.DateTimeFormat("en", { weekday: "short" }).format(bucketStart), bucketStart, addDays(bucketStart, 1));
    });
  }
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const nextMonth = new Date(now.getFullYear(), now.getMonth() + 1, 1);
  const buckets: AnalyticsBucket[] = [];
  for (let start = monthStart, index = 1; start < nextMonth; start = addDays(monthStart, index * 7), index += 1) {
    const end = addDays(start, 7) < nextMonth ? addDays(start, 7) : nextMonth;
    buckets.push(empty(start.toISOString(), `Week ${index}`, start, end));
  }
  return buckets;
}

export function buildAnalytics(data: Bootstrap, period: AnalyticsPeriod, now = new Date()): AnalyticsDataset {
  const buckets = bucketsFor(period, now);
  const first = buckets[0].start;
  const last = buckets[buckets.length - 1].end;
  let hasFocusHistory = false;
  let hasOutcomeHistory = false;

  for (const session of data.focusSessions) {
    if (session.activeSeconds <= 0) continue;
    const startedAt = new Date(session.startedAt);
    if (!Number.isFinite(startedAt.getTime()) || startedAt < first || startedAt >= last) continue;
    const bucket = buckets.find((item) => startedAt >= item.start && startedAt < item.end);
    if (!bucket) continue;
    bucket.focusMinutes += session.activeSeconds / 60;
    hasFocusHistory = true;
  }

  for (const mission of data.missions) {
    if (!["COMPLETED", "FAILED", "MISSED"].includes(mission.status)) continue;
    const recordedAt = missionDate(mission);
    if (!Number.isFinite(recordedAt.getTime()) || recordedAt < first || recordedAt >= last) continue;
    const bucket = buckets.find((item) => recordedAt >= item.start && recordedAt < item.end);
    if (!bucket) continue;
    if (mission.status === "COMPLETED") bucket.completed += 1;
    else if (mission.status === "FAILED") bucket.failed += 1;
    else bucket.missed += 1;
    hasOutcomeHistory = true;
  }

  const completed = buckets.reduce((sum, item) => sum + item.completed, 0);
  const failed = buckets.reduce((sum, item) => sum + item.failed, 0);
  const missed = buckets.reduce((sum, item) => sum + item.missed, 0);
  const focusMinutes = buckets.reduce((sum, item) => sum + item.focusMinutes, 0);
  const summary = hasOutcomeHistory || hasFocusHistory
    ? `${completed} completions, ${failed} failure reports, ${missed} missed outcomes, and ${Math.round(focusMinutes)} focus minutes fall within this period. Missions are grouped by local mission date or due date; focus is grouped by session start.`
    : "No mission outcomes or recorded focus time fall within this period.";
  return { buckets, completed, failed, missed, focusMinutes, hasFocusHistory, hasOutcomeHistory, summary };
}
