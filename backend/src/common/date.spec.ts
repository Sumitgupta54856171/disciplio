import { describe, expect, it } from "vitest";
import { prospectiveTimezone } from "./date.util.js";

describe("prospective timezone snapshots", () => {
  it("retains the active local day's snapshot and applies changes on the next day", () => {
    const latest = { localDate: new Date("2026-12-07T00:00:00Z"), timezoneSnapshot: "America/New_York" };
    expect(prospectiveTimezone("UTC", latest, new Date("2026-12-08T00:00:00Z"))).toBe("America/New_York");
    expect(prospectiveTimezone("UTC", latest, new Date("2026-12-08T05:00:00Z"))).toBe("UTC");
    expect(prospectiveTimezone("UTC", null, new Date("2026-12-08T00:00:00Z"))).toBe("UTC");
  });
});
