import { describe, expect, it } from "vitest";
import { parseScoringPolicy } from "./policy.util.js";

describe("configured scoring policy", () => {
  it("uses the documented provisional defaults for omitted optional fields", () => {
    const policy = parseScoringPolicy({});
    expect(policy.completionHonesty).toBe(1);
    expect(policy.honestFailureHonesty).toBe(2);
    expect(policy.missedHonesty).toBe(-5);
    expect(policy.completionPoints).toBe(70);
    expect(policy.focusDailyCapMinutes).toBe(300);
  });

  it("accepts bounded versioned configuration and rejects unsafe values", () => {
    expect(parseScoringPolicy({ version: "policy-v2", completionPoints: 80 }).version).toBe("policy-v2");
    expect(parseScoringPolicy({ version: "policy-v2", completionPoints: 80 }).completionPoints).toBe(80);
    expect(() => parseScoringPolicy({ completionPoints: -1 })).toThrow();
    expect(() => parseScoringPolicy({ focusDailyCapMinutes: 9999 })).toThrow();
  });
});
