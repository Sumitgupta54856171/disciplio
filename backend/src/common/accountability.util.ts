import type { Transaction } from "./database.util.js";
import { objectValue } from "./presenters.js";

export function isDownwardThresholdCrossing(before: number, after: number, threshold = 700): boolean {
  return before >= threshold && after < threshold;
}

export async function createPenaltyCandidateIfNeeded(
  tx: Transaction,
  userId: string,
  before: number,
  after: number,
  honestyLogId: string,
): Promise<void> {
  if (!isDownwardThresholdCrossing(before, after)) return;
  const [settings, flag] = await Promise.all([
    tx.userSettings.findUnique({ where: { userId } }),
    tx.appSetting.findUnique({ where: { key: "penalty_kill_switch" } }),
  ]);
  if (!settings?.financialConsent || settings.consentRevokedAt || !settings.consentVersion) return;
  if (objectValue(flag?.value).enabled !== true) return;
  await tx.payment.create({
    data: {
      userId,
      honestyLogId,
      type: "PENALTY",
      status: "PENDING_REVIEW",
      amountMinor: 300,
      currency: "USD",
      eventKey: `penalty:${honestyLogId}`,
      consentVersion: settings.consentVersion,
      eligibleAfter: new Date(Date.now() + 72 * 3_600_000),
    },
  });
  await tx.notification.create({
    data: {
      userId,
      type: "BILLING",
      title: "Accountability candidate pending review",
      body: "A USD 3 candidate is pending review after a downward threshold crossing. No charge has been attempted. You may submit an appeal during the review window.",
      href: "/app/billing",
      eventKey: `penalty-notice:${honestyLogId}`,
    },
  });
}
