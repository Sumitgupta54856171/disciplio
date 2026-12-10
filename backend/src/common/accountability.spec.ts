import { describe, expect, it } from "vitest";
import { isDownwardThresholdCrossing } from "./accountability.util.js";

describe("accountability threshold", () => {
  it("matches only a downward crossing, never continued low balances or recovery", () => {
    expect(isDownwardThresholdCrossing(700, 699)).toBe(true);
    expect(isDownwardThresholdCrossing(702, 697)).toBe(true);
    expect(isDownwardThresholdCrossing(699, 695)).toBe(false);
    expect(isDownwardThresholdCrossing(697, 702)).toBe(false);
    expect(isDownwardThresholdCrossing(701, 700)).toBe(false);
  });
});
