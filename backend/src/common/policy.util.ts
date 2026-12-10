import { objectValue } from "./presenters.js";
import type { Transaction } from "./database.util.js";

export interface ScoringPolicy {
  version: string;
  completionHonesty: number;
  honestFailureHonesty: number;
  missedHonesty: number;
  completionPoints: number;
  completionXp: number;
  honestFailureXp: number;
  focusDailyCapMinutes: number;
  focusPointsPerHour: number;
}

export function parseScoringPolicy(input: unknown): ScoringPolicy {
  const value = objectValue(input);
  return {
    version: text(value.version, "provisional-v1", 100),
    completionHonesty: integer(value.completionHonesty, 1, -1000, 1000),
    honestFailureHonesty: integer(value.honestFailureHonesty, 2, -1000, 1000),
    missedHonesty: integer(value.missedHonesty, -5, -1000, 1000),
    completionPoints: integer(value.completionPoints, 70, 0, 10_000),
    completionXp: integer(value.completionXp, 10, 0, 10_000),
    honestFailureXp: integer(value.honestFailureXp, 5, 0, 10_000),
    focusDailyCapMinutes: integer(value.focusDailyCapMinutes, 300, 0, 1440),
    focusPointsPerHour: integer(value.focusPointsPerHour, 30, 0, 1000),
  };
}

export async function configuredScoringPolicy(tx: Transaction): Promise<ScoringPolicy> {
  const setting = await tx.appSetting.findUnique({ where: { key: "scoring_policy" } });
  if (!setting) throw new Error("The scoring_policy reference setting is missing; run the reference-data seed.");
  return parseScoringPolicy(setting.value);
}

function integer(value: unknown, fallback: number, min: number, max: number): number {
  const resolved = value === undefined ? fallback : value;
  if (typeof resolved !== "number" || !Number.isInteger(resolved) || resolved < min || resolved > max) {
    throw new Error(`Scoring policy value must be an integer between ${min} and ${max}.`);
  }
  return resolved;
}

function text(value: unknown, fallback: string, maxLength: number): string {
  const resolved = value === undefined ? fallback : value;
  if (typeof resolved !== "string" || resolved.trim().length === 0 || resolved.length > maxLength) {
    throw new Error("Scoring policy version must be a non-empty bounded string.");
  }
  return resolved;
}
