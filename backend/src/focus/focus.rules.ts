export function focusModeForMinutes(plannedMinutes: number): "POMODORO" | "DEEP" | "CUSTOM" {
  if (plannedMinutes === 25) return "POMODORO";
  if (plannedMinutes === 50 || plannedMinutes === 90) return "DEEP";
  return "CUSTOM";
}

export function boundedActiveSeconds(
  session: {
    status: "ACTIVE" | "PAUSED" | "COMPLETED";
    activeSeconds: number;
    plannedMinutes: number;
    segmentStartedAt: Date | null;
  },
  at: Date,
): number {
  const maximum = session.plannedMinutes * 60;
  if (session.status !== "ACTIVE" || !session.segmentStartedAt) {
    return Math.min(maximum, Math.max(0, session.activeSeconds));
  }
  const running = Math.max(0, Math.floor((at.getTime() - session.segmentStartedAt.getTime()) / 1000));
  return Math.min(maximum, Math.max(0, session.activeSeconds) + running);
}

export function dailyFocusBonus(activeSeconds: number, capMinutes = 300, pointsPerHour = 30): number {
  const minutes = Math.max(0, activeSeconds) / 60;
  return Math.round(pointsPerHour * Math.min(minutes / 60, capMinutes / 60) * 100) / 100;
}
